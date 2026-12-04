import { AppState } from 'react-native'
import { getLedger } from '@/features/finance/ledger'
import {
  FINANCE_KEYS,
  isFinanceSnapshot,
  mergeFinanceSnapshots,
  readFinanceSnapshot,
  snapshotsEqual,
  writeFinanceSnapshot,
  type FinanceSnapshot,
} from '@/features/finance/cloudSnapshot'
import { storageMMKV } from '@/lib/mmkv/stores'
import { supabase } from './supabase'

type SyncPhase = 'local' | 'syncing' | 'synced' | 'offline' | 'conflict' | 'account-mismatch'
export type SyncStatus = {
  phase: SyncPhase
  message?: string
  lastSyncedAt?: string
}
type Listener = (status: SyncStatus, remoteApplied: boolean) => void

const META_KEY = 'finance:cloud-meta:v1'
const OWNER_KEY = 'finance:cloud-owner:v1'
type Meta = {
  ownerId: string
  revision: number
  snapshot: FinanceSnapshot
  lastSyncedAt: string
}

let status: SyncStatus = {
  phase: 'local',
}
let listeners = new Set<Listener>()
let active = false
let runningSync: Promise<void> | null = null
let queued = false
let applyingRemote = false
let timer: ReturnType<typeof setTimeout> | undefined

export function getSyncStatus(): SyncStatus {
  return status
}
export function getLocalOwnerId(): string | undefined {
  return storageMMKV.getString(OWNER_KEY)
}
export function getLastSyncedAt(): string | undefined {
  try {
    const raw = storageMMKV.getString(META_KEY)
    return raw ? (JSON.parse(raw) as Meta).lastSyncedAt : undefined
  } catch {
    return undefined
  }
}
export function subscribeSync(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function publish(next: SyncStatus, remoteApplied = false): void {
  status = next
  listeners.forEach((listener) => listener(next, remoteApplied))
}

function readMeta(ownerId: string): Meta | null {
  try {
    const raw = storageMMKV.getString(META_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Meta
    return value.ownerId === ownerId && Number.isSafeInteger(value.revision) ? value : null
  } catch {
    return null
  }
}

function hasLocalData(snapshot: FinanceSnapshot): boolean {
  return (
    Object.values(snapshot.ledger).some((items) => items.length > 0) ||
    snapshot.scheduledMovements.length > 0 ||
    snapshot.skippedOccurrences.length > 0
  )
}

async function syncOnce(): Promise<void> {
  if (!supabase) return
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (!session) {
    publish({
      phase: 'local',
    })
    return
  }
  const ownerId = session.user.id
  const previousOwner = storageMMKV.getString(OWNER_KEY)
  if (previousOwner && previousOwner !== ownerId) {
    publish({
      phase: 'account-mismatch',
      message:
        'Estos datos locales pertenecen a otra identidad. Inicia sesión con la cuenta original.',
    })
    return
  }
  publish({
    phase: 'syncing',
  })
  getLedger() // Complete the old MMKV migration before taking a snapshot.
  const local = readFinanceSnapshot()
  const meta = readMeta(ownerId)
  const { data: row, error } = await supabase
    .from('finance_state')
    .select('revision,payload')
    .eq('owner_id', ownerId)
    .maybeSingle()
  if (error) throw error
  const remote = row?.payload as FinanceSnapshot | undefined
  if (remote && !isFinanceSnapshot(remote))
    throw new Error(
      'La copia en la nube tiene un formato inválido. No se modificaron tus datos locales.',
    )
  const revision = row?.revision as number | undefined

  let next: FinanceSnapshot
  if (!remote) {
    next = local
  } else if (snapshotsEqual(local, remote)) {
    next = local
  } else if (meta && snapshotsEqual(local, meta.snapshot)) {
    next = remote
  } else if (meta && snapshotsEqual(remote, meta.snapshot)) {
    next = local
  } else if (meta) {
    const merged = mergeFinanceSnapshots(meta.snapshot, local, remote)
    if (!merged) {
      publish({
        phase: 'conflict',
        message:
          'Los mismos datos cambiaron en dos dispositivos. Tus cambios locales se conservaron; elige qué versión mantener.',
      })
      return
    }
    next = merged
  } else if (!hasLocalData(local)) {
    next = remote
  } else {
    publish({
      phase: 'conflict',
      message: 'Este dispositivo y la nube tienen datos diferentes. Elige qué versión conservar.',
    })
    return
  }

  let savedRevision = revision ?? 0
  if (!remote || !snapshotsEqual(next, remote)) {
    const { data: result, error: saveError } = await supabase.rpc('save_finance_state', {
      expected_revision: revision ?? 0,
      next_payload: next,
    })
    if (saveError) throw saveError
    savedRevision = Number(result)
    if (savedRevision === 0) {
      queued = true
      return
    }
  }
  // A local edit can happen during the request. Reconcile it in the next pass.
  const latest = readFinanceSnapshot()
  const remoteApplied = !snapshotsEqual(local, next)
  if (snapshotsEqual(latest, local) && remoteApplied) {
    applyingRemote = true
    try {
      writeFinanceSnapshot(next)
    } finally {
      applyingRemote = false
    }
  } else if (!snapshotsEqual(latest, local)) {
    queued = true
  }
  const lastSyncedAt = new Date().toISOString()
  storageMMKV.set(
    META_KEY,
    JSON.stringify({
      ownerId,
      revision: savedRevision,
      snapshot: next,
      lastSyncedAt,
    } satisfies Meta),
  )
  storageMMKV.set(OWNER_KEY, ownerId)
  publish(
    {
      phase: 'synced',
      lastSyncedAt,
    },
    remoteApplied && snapshotsEqual(latest, local),
  )
}

export function syncFinanceNow(): Promise<void> {
  if (!supabase) return Promise.resolve()
  if (active) {
    queued = true
    return runningSync ?? Promise.resolve()
  }
  active = true
  runningSync = (async () => {
    try {
      do {
        queued = false
        try {
          await syncOnce()
        } catch (error) {
          publish({
            phase: 'offline',
            message: error instanceof Error ? error.message : 'Sin conexión',
          })
          break
        }
      } while (queued)
    } finally {
      active = false
      runningSync = null
    }
  })()
  return runningSync
}

export async function resolveFinanceConflict(choice: 'local' | 'cloud'): Promise<void> {
  if (!supabase) return
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) return
  const ownerId = session.user.id
  const before = readFinanceSnapshot()
  const { data: row, error } = await supabase
    .from('finance_state')
    .select('revision,payload')
    .eq('owner_id', ownerId)
    .maybeSingle()
  if (error) throw error
  if (row && !isFinanceSnapshot(row.payload))
    throw new Error('La copia en la nube tiene un formato inválido.')
  if (!snapshotsEqual(before, readFinanceSnapshot())) {
    throw new Error('Los datos locales cambiaron. Vuelve a elegir qué versión conservar.')
  }
  if (choice === 'cloud' && row) {
    applyingRemote = true
    try {
      writeFinanceSnapshot(row.payload as FinanceSnapshot)
    } finally {
      applyingRemote = false
    }
    const lastSyncedAt = new Date().toISOString()
    storageMMKV.set(
      META_KEY,
      JSON.stringify({
        ownerId,
        revision: row.revision,
        snapshot: row.payload,
        lastSyncedAt,
      } satisfies Meta),
    )
    storageMMKV.set(OWNER_KEY, ownerId)
    publish(
      {
        phase: 'synced',
        lastSyncedAt,
      },
      true,
    )
  } else {
    const local = readFinanceSnapshot()
    const { data: result, error: saveError } = await supabase.rpc('save_finance_state', {
      expected_revision: row?.revision ?? 0,
      next_payload: local,
    })
    if (saveError) throw saveError
    if (Number(result) === 0) {
      await syncFinanceNow()
      return
    }
    const lastSyncedAt = new Date().toISOString()
    storageMMKV.set(
      META_KEY,
      JSON.stringify({
        ownerId,
        revision: Number(result),
        snapshot: local,
        lastSyncedAt,
      } satisfies Meta),
    )
    storageMMKV.set(OWNER_KEY, ownerId)
    publish({
      phase: 'synced',
      lastSyncedAt,
    })
    if (!snapshotsEqual(local, readFinanceSnapshot())) void syncFinanceNow()
  }
}

export function startFinanceSync(): () => void {
  if (!supabase) return () => {}
  const schedule = () => {
    if (applyingRemote) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      void syncFinanceNow()
    }, 600)
  }
  const storageListener = storageMMKV.addOnValueChangedListener((key) => {
    if ((FINANCE_KEYS as readonly string[]).includes(key)) schedule()
  })
  const authListener = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') schedule()
    if (event === 'SIGNED_OUT')
      publish({
        phase: 'local',
      })
  })
  const appListener = AppState.addEventListener('change', (state) => {
    if (state === 'active') schedule()
  })
  void syncFinanceNow()
  return () => {
    storageListener.remove()
    authListener.data.subscription.unsubscribe()
    appListener.remove()
    if (timer) clearTimeout(timer)
  }
}
