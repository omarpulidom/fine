import { storageMMKV } from '@/lib/mmkv/stores'
import type { Ledger } from './ledger'
import type { ScheduledMovement } from './scheduledMovements'

export const FINANCE_KEYS = [
  'finance:ledger:v1',
  'finance:scheduled-movements:v1',
  'finance:skipped-scheduled-occurrences:v1',
] as const

export type FinanceSnapshot = {
  ledger: Ledger
  scheduledMovements: ScheduledMovement[]
  skippedOccurrences: string[]
}

export function isFinanceSnapshot(value: unknown): value is FinanceSnapshot {
  if (!value || typeof value !== 'object') return false
  const snapshot = value as Record<string, unknown>
  if (!snapshot.ledger || typeof snapshot.ledger !== 'object') return false
  const ledger = snapshot.ledger as Record<string, unknown>
  return (
    [
      'accounts',
      'completedMovements',
      'cards',
      'cycles',
      'cardActivity',
      'reconciliations',
    ].every(
      (key) =>
        Array.isArray(ledger[key]) &&
        (ledger[key] as unknown[]).every(
          (item) =>
            !!item &&
            typeof item === 'object' &&
            typeof (item as Record<string, unknown>).id === 'string',
        ),
    ) &&
    Array.isArray(snapshot.scheduledMovements) &&
    snapshot.scheduledMovements.every(
      (item: unknown) =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string',
    ) &&
    Array.isArray(snapshot.skippedOccurrences) &&
    snapshot.skippedOccurrences.every((item: unknown) => typeof item === 'string')
  )
}

export function readFinanceSnapshot(): FinanceSnapshot {
  const ledger = storageMMKV.getString(FINANCE_KEYS[0])
  const scheduled = storageMMKV.getString(FINANCE_KEYS[1])
  const skipped = storageMMKV.getString(FINANCE_KEYS[2])
  return {
    ledger: ledger
      ? (JSON.parse(ledger) as Ledger)
      : {
          accounts: [],
          completedMovements: [],
          cards: [],
          cycles: [],
          cardActivity: [],
          reconciliations: [],
        },
    scheduledMovements: scheduled ? (JSON.parse(scheduled) as ScheduledMovement[]) : [],
    skippedOccurrences: skipped ? (JSON.parse(skipped) as string[]) : [],
  }
}

export function writeFinanceSnapshot(snapshot: FinanceSnapshot): void {
  storageMMKV.set(FINANCE_KEYS[0], JSON.stringify(snapshot.ledger))
  storageMMKV.set(FINANCE_KEYS[1], JSON.stringify(snapshot.scheduledMovements))
  storageMMKV.set(FINANCE_KEYS[2], JSON.stringify(snapshot.skippedOccurrences))
}

export function snapshotsEqual(a: FinanceSnapshot, b: FinanceSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

type Identified = {
  id: string
}

function mergeById<T extends Identified>(base: T[], local: T[], remote: T[]): T[] | null {
  const b = new Map(
    base.map((item) => [
      item.id,
      item,
    ]),
  )
  const l = new Map(
    local.map((item) => [
      item.id,
      item,
    ]),
  )
  const r = new Map(
    remote.map((item) => [
      item.id,
      item,
    ]),
  )
  const ids = [
    ...new Set([
      ...r.keys(),
      ...l.keys(),
      ...b.keys(),
    ]),
  ]
  const result: T[] = []
  for (const id of ids) {
    const previous = b.get(id)
    const mine = l.get(id)
    const theirs = r.get(id)
    const localChanged = JSON.stringify(previous) !== JSON.stringify(mine)
    const remoteChanged = JSON.stringify(previous) !== JSON.stringify(theirs)
    if (localChanged && remoteChanged && JSON.stringify(mine) !== JSON.stringify(theirs))
      return null
    const winner = localChanged ? mine : theirs
    if (winner) result.push(winner)
  }
  return result
}

function mergeStrings(base: string[], local: string[], remote: string[]): string[] | null {
  const merged = mergeById(
    base.map((id) => ({
      id,
    })),
    local.map((id) => ({
      id,
    })),
    remote.map((id) => ({
      id,
    })),
  )
  return merged?.map(({ id }) => id) ?? null
}

export function mergeFinanceSnapshots(
  base: FinanceSnapshot,
  local: FinanceSnapshot,
  remote: FinanceSnapshot,
): FinanceSnapshot | null {
  const collections = [
    'accounts',
    'completedMovements',
    'cards',
    'cycles',
    'cardActivity',
    'reconciliations',
  ] as const
  const ledger = {} as Ledger
  for (const key of collections) {
    // Every ledger collection is an ID-indexed entity set. A simultaneous edit of
    // the same entity is kept unresolved so account balances cannot be lost.
    const merged = mergeById(
      base.ledger[key] as Identified[],
      local.ledger[key] as Identified[],
      remote.ledger[key] as Identified[],
    )
    if (!merged) return null
    ;(ledger as unknown as Record<string, Identified[]>)[key] = merged
  }
  const scheduledMovements = mergeById(
    base.scheduledMovements,
    local.scheduledMovements,
    remote.scheduledMovements,
  )
  const skippedOccurrences = mergeStrings(
    base.skippedOccurrences,
    local.skippedOccurrences,
    remote.skippedOccurrences,
  )
  if (!scheduledMovements || !skippedOccurrences) return null
  const accountIds = new Set(ledger.accounts.map(({ id }) => id))
  const cardIds = new Set(ledger.cards.map(({ id }) => id))
  if (
    ledger.completedMovements.some(
      (item) =>
        !accountIds.has(item.accountId) ||
        (item.counterpartyAccountId && !accountIds.has(item.counterpartyAccountId)),
    )
  )
    return null
  if (ledger.cards.some((item) => !accountIds.has(item.paymentSourceAccountId))) return null
  if (ledger.cycles.some((item) => !cardIds.has(item.cardId))) return null
  if (
    ledger.cardActivity.some(
      (item) =>
        !cardIds.has(item.cardId) ||
        (item.sourceAccountId && !accountIds.has(item.sourceAccountId)),
    )
  )
    return null
  if (
    scheduledMovements.some(
      (item) =>
        (item.accountId && !accountIds.has(item.accountId)) ||
        (item.cardId && !cardIds.has(item.cardId)) ||
        (item.counterpartyAccountId && !accountIds.has(item.counterpartyAccountId)),
    )
  )
    return null
  return {
    ledger,
    scheduledMovements,
    skippedOccurrences,
  }
}
