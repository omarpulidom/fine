import {
  ArrowLeftIcon,
  ArrowsClockwiseIcon,
  ClockIcon,
  CloudIcon,
  DeviceMobileIcon,
  GoogleLogoIcon,
  SignOutIcon,
} from 'phosphor-react-native'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  getLastSyncedAt,
  getSyncStatus,
  resolveFinanceConflict,
  subscribeSync,
  syncFinanceNow,
  type SyncStatus,
} from '@/lib/cloud/financeSync'
import { supabase } from '@/lib/cloud/supabase'

const ink = '#101010'
const muted = '#666'
const danger = '#a93636'
const cardInset = 14
const regular = 'Inter_400Regular'
const medium = 'Inter_500Medium'
const semibold = 'Inter_600SemiBold'

const syncAppearance: Record<
  SyncStatus['phase'],
  {
    label: string
    color: string
    background: string
  }
> = {
  synced: {
    label: 'Datos al día',
    color: '#276041',
    background: '#e9f3ec',
  },
  syncing: {
    label: 'Sincronizando',
    color: '#404754',
    background: '#edf0f4',
  },
  local: {
    label: 'Pendiente',
    color: '#555',
    background: '#f1f1f1',
  },
  offline: {
    label: 'Sin conexión',
    color: '#555',
    background: '#f1f1f1',
  },
  conflict: {
    label: 'Por resolver',
    color: '#795022',
    background: '#fbf0df',
  },
  'account-mismatch': {
    label: 'Cuenta diferente',
    color: '#795022',
    background: '#fbf0df',
  },
}

const dateTime = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'short',
  timeStyle: 'short',
})

function formatSyncTime(value: string | undefined): string {
  const date = value ? new Date(value) : undefined
  return date && !Number.isNaN(date.getTime()) ? dateTime.format(date) : 'Nunca'
}

export default function SettingsScreen() {
  const router = useRouter()
  const [status, setStatus] = useState(getSyncStatus)
  const [lastSyncedAt, setLastSyncedAt] = useState(getLastSyncedAt)
  const [email, setEmail] = useState<string | null>(null)
  const [action, setAction] = useState<'sync' | 'resolve' | 'logout' | null>(null)

  useEffect(() => {
    let mounted = true
    const unsubscribe = subscribeSync((next) => {
      setStatus(next)
      setLastSyncedAt(getLastSyncedAt())
    })
    void supabase?.auth.getSession().then(({ data }) => {
      if (mounted) setEmail(data.session?.user.email ?? null)
    })
    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  async function syncNow() {
    setAction('sync')
    try {
      await syncFinanceNow()
    } finally {
      setStatus(getSyncStatus())
      setLastSyncedAt(getLastSyncedAt())
      setAction(null)
    }
  }

  function resolve(choice: 'local' | 'cloud') {
    Alert.alert(
      'Elegir datos',
      choice === 'local'
        ? 'Los datos de este dispositivo reemplazarán la copia en la nube.'
        : 'La copia en la nube reemplazará los datos de este dispositivo.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Continuar',
          onPress: () => {
            setAction('resolve')
            void resolveFinanceConflict(choice)
              .catch((caught: unknown) => {
                Alert.alert(
                  'No se pudo resolver',
                  caught instanceof Error ? caught.message : 'Inténtalo de nuevo.',
                )
              })
              .finally(() => setAction(null))
          },
        },
      ],
    )
  }

  async function logout() {
    if (!supabase) return
    setAction('logout')
    try {
      const { error } = await supabase.auth.signOut({
        scope: 'local',
      })
      if (error) throw error
    } catch (caught) {
      Alert.alert(
        'No se pudo cerrar sesión',
        caught instanceof Error ? caught.message : 'Inténtalo de nuevo.',
      )
    } finally {
      setAction(null)
    }
  }

  const appearance = syncAppearance[status.phase]
  const syncing = action === 'sync' || status.phase === 'syncing'
  const busy = action !== null

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navigation}>
        <TouchableOpacity
          accessibilityRole='button'
          accessibilityLabel='Volver'
          activeOpacity={0.72}
          onPress={() => router.back()}
          style={styles.back}
        >
          <ArrowLeftIcon size={21} color={ink} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text accessibilityRole='header' style={styles.heading}>
          Configuración
        </Text>

        <View
          style={[
            styles.card,
            styles.profile,
          ]}
        >
          <View style={styles.provider}>
            <GoogleLogoIcon size={14} color={muted} />
            <Text style={styles.secondary}>Cuenta de Google</Text>
          </View>
          {email && (
            <Text style={styles.email} numberOfLines={2}>
              {email}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole='header' style={styles.sectionTitle}>
            Datos y sincronización
          </Text>
          <View
            style={[
              styles.card,
              styles.syncCard,
            ]}
          >
            <View style={styles.syncHeader}>
              <View style={styles.cloudMark}>
                <CloudIcon size={21} color={ink} />
              </View>
              <View style={styles.syncTitle}>
                <Text style={styles.rowTitle}>Copia en la nube</Text>
                <View
                  accessibilityLiveRegion='polite'
                  style={[
                    styles.status,
                    {
                      backgroundColor: appearance.background,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: appearance.color,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color: appearance.color,
                      },
                    ]}
                  >
                    {appearance.label}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole='button'
                accessibilityLabel={syncing ? 'Sincronizando' : 'Sincronizar ahora'}
                accessibilityState={{
                  disabled: busy || syncing,
                  busy: syncing,
                }}
                activeOpacity={0.72}
                disabled={busy || syncing}
                onPress={() => {
                  void syncNow()
                }}
                style={[
                  styles.syncButton,
                  (busy || syncing) && styles.dimmed,
                ]}
              >
                {syncing ? (
                  <ActivityIndicator color={ink} size='small' />
                ) : (
                  <ArrowsClockwiseIcon size={19} color={ink} />
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.lastSync}>
              <ClockIcon size={16} color={muted} />
              <Text
                style={[
                  styles.secondary,
                  styles.lastSyncLabel,
                ]}
              >
                Última sincronización
              </Text>
              <Text style={styles.lastSyncValue}>{formatSyncTime(lastSyncedAt)}</Text>
            </View>

            {!!status.message && (
              <Text
                style={[
                  styles.message,
                  {
                    color: appearance.color,
                    backgroundColor: appearance.background,
                  },
                ]}
              >
                {status.message}
              </Text>
            )}

            {status.phase === 'conflict' && (
              <View style={styles.conflictActions}>
                <TouchableOpacity
                  accessibilityRole='button'
                  accessibilityState={{
                    disabled: busy,
                  }}
                  activeOpacity={0.72}
                  disabled={busy}
                  onPress={() => resolve('local')}
                  style={[
                    styles.conflictAction,
                    busy && styles.dimmed,
                  ]}
                >
                  <DeviceMobileIcon size={18} color={ink} />
                  <Text style={styles.conflictLabel}>Conservar datos de este dispositivo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole='button'
                  accessibilityState={{
                    disabled: busy,
                  }}
                  activeOpacity={0.72}
                  disabled={busy}
                  onPress={() => resolve('cloud')}
                  style={[
                    styles.conflictAction,
                    busy && styles.dimmed,
                  ]}
                >
                  <CloudIcon size={18} color={ink} />
                  <Text style={styles.conflictLabel}>Usar datos de la nube</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole='button'
          accessibilityState={{
            disabled: busy,
            busy: action === 'logout',
          }}
          activeOpacity={0.72}
          disabled={busy}
          onPress={() => {
            void logout()
          }}
          style={[
            styles.card,
            styles.logout,
            busy && styles.dimmed,
          ]}
        >
          <View style={styles.logoutRow}>
            <Text style={styles.logoutText}>
              {action === 'logout' ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </Text>
            {action === 'logout' ? (
              <ActivityIndicator size='small' color={danger} />
            ) : (
              <SignOutIcon size={19} color={danger} />
            )}
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f6f6f6',
  },
  navigation: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 10,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  heading: {
    color: ink,
    fontFamily: semibold,
    fontSize: 32,
    letterSpacing: -1,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#e1e1e1',
  },
  profile: {
    gap: 5,
    paddingVertical: 16,
    paddingHorizontal: cardInset,
  },
  email: {
    fontFamily: semibold,
    fontSize: 15,
    color: ink,
  },
  provider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  secondary: {
    fontFamily: regular,
    fontSize: 13,
    color: muted,
  },
  section: {
    marginTop: 26,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: semibold,
    fontSize: 15,
    color: ink,
  },
  syncCard: {
    paddingHorizontal: cardInset,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 8,
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  cloudMark: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#f3f3f3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTitle: {
    flex: 1,
    gap: 5,
    alignItems: 'flex-start',
  },
  rowTitle: {
    fontFamily: semibold,
    fontSize: 15,
    color: ink,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    flexShrink: 1,
    fontFamily: medium,
    fontSize: 11,
  },
  lastSync: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e6e6e6',
    paddingTop: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lastSyncLabel: {
    flex: 1,
  },
  lastSyncValue: {
    flexShrink: 1,
    fontFamily: medium,
    fontSize: 13,
    color: ink,
    textAlign: 'right',
  },
  message: {
    borderRadius: 10,
    padding: 11,
    fontFamily: regular,
    fontSize: 13,
    lineHeight: 19,
  },
  conflictActions: {
    gap: 8,
  },
  conflictAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#d9d9d9',
  },
  conflictLabel: {
    flex: 1,
    fontFamily: medium,
    fontSize: 13,
    color: ink,
  },
  syncButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#f3f3f3',
  },
  dimmed: {
    opacity: 0.68,
  },
  logout: {
    alignSelf: 'stretch',
    marginTop: 20,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: cardInset,
    paddingVertical: 12,
  },
  logoutText: {
    flexShrink: 1,
    fontFamily: medium,
    fontSize: 14,
    color: danger,
  },
})
