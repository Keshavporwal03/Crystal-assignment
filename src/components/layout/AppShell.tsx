import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { BarChart3, ClipboardPenLine, History, LayoutDashboard, LogOut, Menu, Moon, Sparkles, Sun, TrendingUp, Users, X, GitCommitVertical } from 'lucide-react'
import { Drawer, Dialog, DialogClose, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/common'
import { useAuth } from '@/context/auth'
import { useTheme } from '@/context/theme'
import { cn } from '@/lib/utils'

const MANAGER_NAV = [
  { to: '/manager', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/manager/employees', label: 'Employees', icon: Users },
  { to: '/manager/review', label: 'New review', icon: ClipboardPenLine },
  { to: '/manager/history', label: 'Review history', icon: History },
  { to: '/manager/analytics', label: 'Team analytics', icon: BarChart3 },
]
const EMPLOYEE_NAV = [
  { to: '/employee', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/employee/timeline', label: 'Timeline', icon: GitCommitVertical },
  { to: '/employee/analytics', label: 'Analytics', icon: TrendingUp },
  { to: '/employee/assistant', label: 'AI assistant', icon: Sparkles },
]

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 32 32" className="size-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M8 19l8-9 8 9" /></svg>
      </span>
      <div className="leading-tight">
        <div className="text-sm font-semibold">Crystal People</div>
        <div className="text-[11px] text-muted-foreground">Lite · Performance</div>
      </div>
    </div>
  )
}

function NavList({ items, onNavigate }: { items: typeof MANAGER_NAV; onNavigate?: () => void }) {
  return (
    <nav className="mt-6 flex flex-col gap-0.5" aria-label="Main">
      {items.map(({ to, label, icon: Icon, ...rest }) => (
        <NavLink
          key={to}
          to={to}
          end={'end' in rest ? rest.end : false}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn('flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', isActive && 'bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary')
          }
        >
          <Icon className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { profile } = useAuth()
  const items = profile?.role === 'manager' ? MANAGER_NAV : EMPLOYEE_NAV
  return (
    <div className="flex h-full flex-col p-4">
      <Brand />
      <NavList items={items} onNavigate={onNavigate} />
      <div className="mt-auto rounded-lg bg-muted p-3 text-xs text-muted-foreground">
        Prototype with <span className="font-medium text-foreground">demo data</span>. AI output is advisory and never replaces manager judgement.
      </div>
    </div>
  )
}

export default function AppShell() {
  const { profile, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const [open, setOpen] = useState(false)

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r bg-card lg:block"><Sidebar /></aside>

      <Dialog open={open} onOpenChange={setOpen}>
        <Drawer aria-describedby="nav-desc">
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          <DialogDescription id="nav-desc" className="sr-only">Main navigation</DialogDescription>
          <DialogClose asChild><Button variant="ghost" size="icon" className="absolute right-2 top-3" aria-label="Close menu"><X /></Button></DialogClose>
          <Sidebar onNavigate={() => setOpen(false)} />
        </Drawer>
      </Dialog>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/85 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></Button>
          <div className="lg:hidden"><Brand /></div>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
            {profile && (
              <div className="hidden items-center gap-2 border-l pl-3 sm:flex">
                <Avatar name={profile.full_name} />
                <div className="leading-tight">
                  <div className="text-sm font-medium">{profile.full_name}</div>
                  <div className="text-[11px] capitalize text-muted-foreground">{profile.role}</div>
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={() => signOut()}><LogOut />Sign out</Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8 lg:py-8"><Outlet /></main>
      </div>
    </div>
  )
}
