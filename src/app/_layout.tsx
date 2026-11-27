import '../global.css'
import { useFonts } from '@expo-google-fonts/inter'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AppFonts } from '@/components/fonts/fonts'
import { AppProviders } from '@/components/Providers/AppProviders'
import { InstrumentDetailTransitionProvider } from '@/components/finance/InstrumentDetailTransition'
import { AuthGate } from '@/components/auth/AuthGate'
import { startFinanceSync } from '@/lib/cloud/financeSync'

SplashScreen.preventAutoHideAsync()

function RootStack() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  )
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...AppFonts,
  })

  useEffect(() => {
    return startFinanceSync()
  }, [])

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync()
    }
  }, [
    loaded,
    error,
  ])

  if (!loaded && !error) {
    return null
  }

  return (
    <GestureHandlerRootView
      style={{
        flex: 1,
      }}
    >
      <AppProviders>
        <AuthGate>
          <InstrumentDetailTransitionProvider>
            <RootStack />
          </InstrumentDetailTransitionProvider>
        </AuthGate>
      </AppProviders>
    </GestureHandlerRootView>
  )
}
