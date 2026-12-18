import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/form'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/common'
import { useAuth } from '@/context/auth'
import { isConfigured } from '@/lib/supabase'
import demo from '@/data/demo-users.json'

export default function Login() {
  const { session, profile, loading, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && session && profile) return <Navigate to={profile.role === 'manager' ? '/manager' : '/employee'} replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) { setError('Enter your email and password.'); return }
    setBusy(true)
    const err = await signIn(email, password)
    setBusy(false)
    if (err) setError(err)
  }
  const fill = (em: string) => { setEmail(em); setPassword(demo.password); setError(null) }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <div className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <svg viewBox="0 0 32 32" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 19l8-9 8 9" /></svg>
            </span>
            <div className="leading-tight"><div className="font-semibold">Crystal People</div><div className="text-xs text-muted-foreground">Lite · Monthly performance check-ins</div></div>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use your work email. Demo accounts are listed alongside.</p>

          {!isConfigured && (
            <div role="alert" className="mt-4 rounded-md border border-danger/30 bg-danger-soft p-3 text-xs text-danger">
              Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see README).
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} placeholder="you@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} className="pr-10" />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Sign in</Button>
          </form>

          <div className="mt-6 flex gap-2 rounded-md bg-muted p-3 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <span>Accounts use Supabase Auth, but the demo password is shared publicly for evaluation. Do not reuse it, and do not enter real employee data.</span>
          </div>
        </div>
      </div>

      <div className="border-t bg-muted/50 px-6 py-10 lg:border-l lg:border-t-0">
        <div className="mx-auto max-w-md">
          <div className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="size-4" />Demo credentials</div>
          <p className="mt-1 text-xs text-muted-foreground">All records are fictional demo data. Password for every account: <code className="rounded bg-card px-1.5 py-0.5 font-mono text-foreground">{demo.password}</code></p>

          <h2 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Manager</h2>
          <button type="button" onClick={() => fill(demo.manager.email)} className="w-full text-left">
            <Card className="flex items-center gap-3 p-3 transition-colors hover:border-primary">
              <Avatar name={demo.manager.full_name} />
              <div className="min-w-0 flex-1"><div className="text-sm font-medium">{demo.manager.full_name}</div><div className="truncate text-xs text-muted-foreground">{demo.manager.email}</div></div>
              <span className="text-xs font-medium text-primary">Use</span>
            </Card>
          </button>

          <h2 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Employees ({demo.employees.length})</h2>
          <div className="max-h-[22rem] space-y-1.5 overflow-y-auto pr-1">
            {demo.employees.map((u) => (
              <button key={u.email} type="button" onClick={() => fill(u.email)} className="w-full text-left">
                <Card className="flex items-center gap-3 p-2.5 transition-colors hover:border-primary">
                  <Avatar name={u.full_name} className="size-7" />
                  <div className="min-w-0 flex-1"><div className="text-sm font-medium">{u.full_name} <span className="font-normal text-muted-foreground">· {u.department}</span></div><div className="truncate text-xs text-muted-foreground">{u.email}</div></div>
                  <span className="text-xs font-medium text-primary">Use</span>
                </Card>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
