import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider, useAuth } from '@/context/auth'
import { ThemeProvider, useTheme } from '@/context/theme'
import AppShell from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui/skeleton'
import Login from '@/pages/Login'
import ManagerOverview from '@/pages/manager/Overview'
import Employees from '@/pages/manager/Employees'
import NewReview from '@/pages/manager/NewReview'
import History from '@/pages/manager/History'
import Analytics from '@/pages/manager/Analytics'
import EmployeeOverview from '@/pages/employee/Overview'
import Timeline from '@/pages/employee/Timeline'
import EmployeeAnalytics from '@/pages/employee/Analytics'
import Assistant from '@/pages/employee/Assistant'
import type { Role } from '@/lib/types'
import { Button } from '@/components/ui/button'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } } })

function Guard({ role }: { role: Role }) {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <div className="p-8"><Skeleton className="h-8 w-48" /></div>
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-medium">No people record is linked to this account.</p>
      <Button variant="outline" onClick={() => signOut()}>Sign out</Button>
    </div>
  )
  if (profile.role !== role) return <Navigate to={profile.role === 'manager' ? '/manager' : '/employee'} replace />
  return <AppShell />
}

function Home() {
  const { session, profile, loading } = useAuth()
  if (loading) return <div className="p-8"><Skeleton className="h-8 w-48" /></div>
  if (!session || !profile) return <Navigate to="/login" replace />
  return <Navigate to={profile.role === 'manager' ? '/manager' : '/employee'} replace />
}

function NotFound() {
  return <div className="flex min-h-screen flex-col items-center justify-center gap-3"><p className="text-lg font-semibold">Page not found</p><Button asChild><a href="/">Go home</a></Button></div>
}

function Themed() {
  const { theme } = useTheme()
  return <Toaster theme={theme} position="top-right" richColors closeButton />
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/manager" element={<Guard role="manager" />}>
                <Route index element={<ManagerOverview />} />
                <Route path="employees" element={<Employees />} />
                <Route path="review" element={<NewReview />} />
                <Route path="history" element={<History />} />
                <Route path="analytics" element={<Analytics />} />
              </Route>
              <Route path="/employee" element={<Guard role="employee" />}>
                <Route index element={<EmployeeOverview />} />
                <Route path="timeline" element={<Timeline />} />
                <Route path="analytics" element={<EmployeeAnalytics />} />
                <Route path="assistant" element={<Assistant />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
          <Themed />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
