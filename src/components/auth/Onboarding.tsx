import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { GoogleLogoIcon } from 'phosphor-react-native'

type Props = {
  mode: 'ready' | 'loading' | 'unavailable' | 'mismatch'
  error?: string | null
  onGoogle: () => Promise<void>
  onChangeAccount: () => Promise<void>
}

export function Onboarding({ mode, error, onGoogle, onChangeAccount }: Props) {
  const { width } = useWindowDimensions()
  const [busy, setBusy] = useState(false)
  const entrance = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 650,
      useNativeDriver: true,
    }).start()
  }, [
    entrance,
  ])

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: '#090909',
      }}
    >
      <View
        style={{
          flex: 1,
          paddingHorizontal: 30,
          paddingTop: 22,
          paddingBottom: 26,
        }}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            minHeight: 320,
          }}
        >
          <View
            pointerEvents='none'
            style={{
              position: 'absolute',
              left: -30,
              right: -30,
              top: '18%',
              opacity: 0.48,
            }}
          >
            <Svg width={width} height={250} viewBox='0 0 390 250'>
              <Path
                d='M0 196 C35 184 49 188 80 155 S128 154 154 128 S205 119 238 80 S288 85 310 53 S365 36 390 21'
                stroke='#4a4a4a'
                strokeWidth={1.2}
                fill='none'
              />
              <Path
                d='M0 224 C48 211 69 218 105 197 S156 182 188 162 S240 149 270 128 S328 105 390 92'
                stroke='#2e2e2e'
                strokeWidth={1}
                fill='none'
              />
            </Svg>
          </View>
          <Animated.View
            style={{
              opacity: entrance,
              transform: [
                {
                  translateY: entrance.interpolate({
                    inputRange: [
                      0,
                      1,
                    ],
                    outputRange: [
                      12,
                      0,
                    ],
                  }),
                },
              ],
            }}
          >
            <Text
              style={{
                color: '#fff',
                fontFamily: 'Inter_500Medium',
                fontSize: 86,
                letterSpacing: -7,
                lineHeight: 103,
              }}
            >
              fine
            </Text>
          </Animated.View>
        </View>

        <View
          style={{
            transform: [
              {
                translateY: -32,
              },
            ],
          }}
        >
          <Text
            style={{
              color: '#fff',
              fontFamily: 'Inter_500Medium',
              fontSize: 23,
              lineHeight: 30,
              letterSpacing: -0.7,
            }}
          >
            Todo en un solo lugar.
          </Text>
          <Text
            style={{
              color: '#898989',
              fontFamily: 'Inter_400Regular',
              fontSize: 14,
              lineHeight: 21,
              marginTop: 9,
              marginBottom: 28,
            }}
          >
            Consulta tus cuentas, movimientos y proyecciones. Tus datos estarán disponibles en este
            dispositivo y se sincronizarán con tu cuenta.
          </Text>

          {mode === 'loading' ? (
            <View
              style={{
                height: 60,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ActivityIndicator color='#fff' />
            </View>
          ) : mode === 'unavailable' ? (
            <Text
              style={{
                color: '#c4c4c4',
                fontFamily: 'Inter_400Regular',
                fontSize: 14,
                lineHeight: 21,
              }}
            >
              Falta configurar la conexión con Supabase para iniciar sesión.
            </Text>
          ) : mode === 'mismatch' ? (
            <>
              <Text
                style={{
                  color: '#c4c4c4',
                  fontFamily: 'Inter_400Regular',
                  fontSize: 14,
                  lineHeight: 21,
                  marginBottom: 18,
                }}
              >
                Este dispositivo contiene datos de otra cuenta. Entra con la cuenta de Google que
                usaste antes.
              </Text>
              <SignInButton
                label='Cambiar de cuenta'
                busy={busy}
                onPress={() => {
                  void run(onChangeAccount)
                }}
              />
            </>
          ) : (
            <SignInButton
              label='Continuar con Google'
              busy={busy}
              onPress={() => {
                void run(onGoogle)
              }}
              google
            />
          )}

          {!!error && (
            <Text
              style={{
                color: '#f0a6a6',
                fontFamily: 'Inter_400Regular',
                fontSize: 13,
                lineHeight: 19,
                marginTop: 15,
              }}
            >
              {error}
            </Text>
          )}
          <Text
            style={{
              color: '#696969',
              fontFamily: 'Inter_400Regular',
              fontSize: 12,
              lineHeight: 18,
              textAlign: 'center',
              marginTop: 24,
            }}
          >
            Una sola cuenta para mantener tus finanzas contigo.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  )
}

function SignInButton({
  label,
  busy,
  onPress,
  google = false,
}: {
  label: string
  busy: boolean
  onPress: () => void
  google?: boolean
}) {
  return (
    <Pressable
      accessibilityRole='button'
      disabled={busy}
      onPress={onPress}
      style={{
        height: 60,
        borderRadius: 20,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 11,
        opacity: busy ? 0.7 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator color='#111' />
      ) : (
        <>
          {google && <GoogleLogoIcon size={21} color='#111' weight='bold' />}
          <Text
            style={{
              color: '#111',
              fontFamily: 'Inter_600SemiBold',
              fontSize: 15,
            }}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  )
}
