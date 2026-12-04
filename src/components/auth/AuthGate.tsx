import type { Session } from '@supabase/supabase-js'
import * as WebBrowser from 'expo-web-browser'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { getLocalOwnerId, syncFinanceNow } from '@/lib/cloud/financeSync'
import { supabase } from '@/lib/cloud/supabase'
import { Onboarding } from './Onboarding'

WebBrowser.maybeCompleteAuthSession()

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)
  const [syncReady, setSyncReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ownerId = getLocalOwnerId()
  const mismatch = !!session && !!ownerId && ownerId !== session.user.id

  useEffect(() => {
    if (!supabase) {
      setChecking(false)
      return
    }
    let mounted = true
    const auth = supabase.auth.onAuthStateChange((_event, next) => {
      if (!mounted) return
      setSession(next)
      setChecking(false)
    })
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!mounted) return
        setSession(data.session)
        setError(sessionError?.message ?? null)
        setChecking(false)
      })
      .catch((caught: unknown) => {
        if (!mounted) return
        setError(caught instanceof Error ? caught.message : 'No se pudo comprobar la sesión.')
        setChecking(false)
      })
    return () => {
      mounted = false
      auth.data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session || mismatch) {
      setSyncReady(false)
      return
    }
    let mounted = true
    setSyncReady(false)
    void syncFinanceNow().then(() => {
      if (mounted) setSyncReady(true)
    })
    return () => {
      mounted = false
    }
  }, [
    session?.user.id,
    mismatch,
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
      setError(null)
    }
  }

  if (!supabase || checking || !session || mismatch || !syncReady) {
    const mode = !supabase
      ? 'unavailable'
      : checking || (session && !mismatch)
        ? 'loading'
        : mismatch
          ? 'mismatch'
          : 'ready'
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
