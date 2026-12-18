import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Employee } from '@/lib/types'

interface AuthState {
  session: Session | null
  profile: Employee | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}
const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Employee | null>(null)
  const [booting, setBooting] = useState(true)
  const [loadedUid, setLoadedUid] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setBooting(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id
  useEffect(() => {
    if (!uid) { setProfile(null); setLoadedUid(null); return }
    let cancelled = false
    supabase.from('employees').select('*').eq('id', uid).maybeSingle().then(({ data }) => {
      if (!cancelled) { setProfile((data as Employee) ?? null); setLoadedUid(uid) }
    })
    return () => { cancelled = true }
  }, [uid])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return null
    return error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message
  }, [])
  const signOut = useCallback(async () => { await supabase.auth.signOut() }, [])

  const value = useMemo(
    () => ({ session, profile, loading: booting || (!!uid && loadedUid !== uid), signIn, signOut }),
    [session, profile, booting, uid, loadedUid, signIn, signOut],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}
