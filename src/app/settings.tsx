import * as Icon from '@/components/ui/PhosphorIcons'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  getLastSyncedAt,
  getSyncStatus,
  resolveFinanceConflict,
  subscribeSync,
  syncFinanceNow,
} from '@/lib/cloud/financeSync'
import { supabase } from '@/lib/cloud/supabase'

const ink = '#101010'
const muted = '#858585'
const regular = 'Inter_400Regular'
const medium = 'Inter_500Medium'
const semibold = 'Inter_600SemiBold'

function formatSyncTime(value: string | undefined): string {
  if (!value) return 'Aún no se ha sincronizado'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Aún no se ha sincronizado'
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function SettingsScreen() {
  const router = useRouter()
  const [status, setStatus] = useState(getSyncStatus)
  const [lastSyncedAt, setLastSyncedAt] = useState(getLastSyncedAt)
  const [email, setEmail] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const unsubscribe = subscribeSync((next) => {
      setStatus(next)
      setLastSyncedAt(getLastSyncedAt())
    })
    void supabase?.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null))
    return unsubscribe
  }, [])

  async function syncNow() {
    setBusy(true)
    try { await syncFinanceNow() }
    finally {
      setStatus(getSyncStatus())
      setLastSyncedAt(getLastSyncedAt())
      setBusy(false)
    }
  }

  function resolve(choice: 'local' | 'cloud') {
    Alert.alert('Elegir datos', choice === 'local'
      ? 'Los datos de este dispositivo reemplazarán la copia en la nube.'
      : 'La copia en la nube reemplazará los datos de este dispositivo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Continuar', onPress: () => {
        void resolveFinanceConflict(choice).catch((caught: unknown) => {
          Alert.alert('No se pudo resolver', caught instanceof Error ? caught.message : 'Inténtalo de nuevo.')
        })
      } },
    ])
  }

  async function logout() {
    if (!supabase) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch (caught) {
      Alert.alert('No se pudo cerrar sesión', caught instanceof Error ? caught.message : 'Inténtalo de nuevo.')
    } finally { setBusy(false) }
  }

  const phaseText = status.phase === 'synced' ? 'Datos al día'
    : status.phase === 'syncing' ? 'Sincronizando…'
    : status.phase === 'conflict' ? 'Hay cambios por resolver'
    : status.phase === 'offline' ? 'Sin conexión con la nube'
    : status.phase === 'account-mismatch' ? 'Cuenta diferente'
    : 'Pendiente de sincronización'

  return <SafeAreaView style={{ flex: 1, backgroundColor: '#f6f6f6' }}>
    <View style={{ paddingHorizontal: 24, paddingTop: 7, paddingBottom: 12 }}>
      <Pressable accessibilityLabel='Volver' onPress={() => router.back()}
        style={{ width: 40, height: 42, justifyContent: 'center' }}>
        <Icon.ArrowLeftIcon size={23} color={ink} />
      </Pressable>
    </View>
    <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 45 }}>
      <Text style={{ color: ink, fontFamily: semibold, fontSize: 28, letterSpacing: -0.8, marginTop: 5 }}>
        Configuración
      </Text>
      <Text style={{ color: muted, fontFamily: regular, fontSize: 14, marginTop: 9 }} numberOfLines={1}>
        {email ?? 'Cuenta de Google'}
      </Text>

      <Text style={{ color: ink, fontFamily: medium, fontSize: 17, marginTop: 42, marginBottom: 16 }}>
        Sincronización
      </Text>
      <View style={{ backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 19, paddingVertical: 19 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: status.phase === 'synced' ? ink : '#aaa' }} />
          <Text style={{ color: ink, fontFamily: medium, fontSize: 15 }}>{phaseText}</Text>
        </View>
        <Text style={{ color: muted, fontFamily: regular, fontSize: 13, lineHeight: 20, marginTop: 10 }}>
          Última sincronización: {formatSyncTime(lastSyncedAt)}
        </Text>
        {!!status.message && <Text style={{ color: muted, fontFamily: regular, fontSize: 13, lineHeight: 19, marginTop: 9 }}>
          {status.message}
        </Text>}
      </View>

      <Pressable accessibilityRole='button' disabled={busy} onPress={() => { void syncNow() }}
        style={{ backgroundColor: ink, borderRadius: 16, paddingVertical: 17, alignItems: 'center', marginTop: 14, opacity: busy ? 0.6 : 1 }}>
        <Text style={{ color: '#fff', fontFamily: medium, fontSize: 15 }}>{busy ? 'Sincronizando…' : 'Sincronizar ahora'}</Text>
      </Pressable>

      {status.phase === 'conflict' && <View style={{ gap: 10, marginTop: 16 }}>
        <SecondaryButton label='Conservar datos de este dispositivo' onPress={() => resolve('local')} />
        <SecondaryButton label='Usar datos de la nube' onPress={() => resolve('cloud')} />
      </View>}

      <Text style={{ color: ink, fontFamily: medium, fontSize: 17, marginTop: 45, marginBottom: 16 }}>
        Cuenta
      </Text>
      <SecondaryButton label='Cerrar sesión' onPress={() => { void logout() }} />
    </ScrollView>
  </SafeAreaView>
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole='button' onPress={onPress}
    style={{ backgroundColor: '#fff', borderRadius: 16, paddingVertical: 17, paddingHorizontal: 19 }}>
    <Text style={{ color: ink, fontFamily: medium, fontSize: 15 }}>{label}</Text>
  </Pressable>
}
