import type { Session } from '@supabase/supabase-js'
import * as SplashScreen from 'expo-splash-screen'
import * as WebBrowser from 'expo-web-browser'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { getLocalOwnerId, syncFinanceNow } from '@/lib/cloud/financeSync'
import { supabase } from '@/lib/cloud/supabase'
import { Onboarding } from './Onboarding'

WebBrowser.maybeCompleteAuthSession()

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(supabase !== null)
  const [initialSyncUserId, setInitialSyncUserId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const userId = session?.user.id
  const ownerId = getLocalOwnerId()
  const mismatch = !!userId && !!ownerId && ownerId !== userId
  const needsInitialSync = !!userId && !ownerId && initialSyncUserId !== userId
  const waiting = checking || needsInitialSync

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    let sessionChanged = false
    const auth = supabase.auth.onAuthStateChange((event, next) => {
      if (!mounted || event === 'INITIAL_SESSION') return
      sessionChanged = true
      setSession(next)
      if (!next) setInitialSyncUserId(null)
      setError(null)
      setChecking(false)
    })
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!mounted || sessionChanged) return
        setSession(data.session)
        setError(sessionError?.message ?? null)
        setChecking(false)
      })
      .catch((caught: unknown) => {
        if (!mounted || sessionChanged) return
        setError(caught instanceof Error ? caught.message : 'No se pudo comprobar la sesión.')
        setChecking(false)
      })
    return () => {
      mounted = false
      auth.data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!userId || !needsInitialSync) return
    let mounted = true
    const finish = () => {
      if (mounted) setInitialSyncUserId(userId)
    }
    void syncFinanceNow().then(finish, finish)
    return () => {
      mounted = false
    }
  }, [
    userId,
    needsInitialSync,
  ])

  useEffect(() => {
    if (!waiting) void SplashScreen.hideAsync()
  }, [
    waiting,
  ])

  async function google() {
    if (!supabase) return
    setError(null)
    try {
      const redirectTo = 'fine://cloud-auth'
      const { data, error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      })
      if (authError) throw authError
      if (!data.url) throw new Error('No se pudo iniciar el acceso con Google.')
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo)
      if (result.type !== 'success') return
      const code = new URL(result.url).searchParams.get('code')
      if (!code) throw new Error('Google no devolvió el código de acceso.')
      const exchanged = await supabase.auth.exchangeCodeForSession(
        code,
        data.flowId
          ? {
              flowId: data.flowId,
            }
          : undefined,
      )
      if (exchanged.error) throw exchanged.error
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo iniciar sesión.')
    }
  }

  async function changeAccount() {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut({
      scope: 'local',
    })
    if (signOutError) setError(signOutError.message)
    else {
      setSession(null)
      setInitialSyncUserId(null)
      setError(null)
    }
  }

  if (waiting) {
    return (
      <View style={styles.startup}>
        <StatusBar style='dark' backgroundColor='#f6f6f6' />
        <ActivityIndicator color='#101010' accessibilityLabel='Preparando Fine' />
      </View>
    )
  }

  if (!supabase || !session || mismatch) {
    const mode = !supabase ? 'unavailable' : mismatch ? 'mismatch' : 'ready'
    return (
      <>
        <StatusBar style='light' backgroundColor='#090909' />
        <Onboarding mode={mode} error={error} onGoogle={google} onChangeAccount={changeAccount} />
      </>
    )
  }

  return (
    <>
      <StatusBar style='dark' backgroundColor='#f6f6f6' />
      {children}
    </>
  )
}

const styles = StyleSheet.create({
  startup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f6f6f6',
  },
})
