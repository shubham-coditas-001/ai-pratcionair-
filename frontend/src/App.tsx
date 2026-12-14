import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { RequireAuth, RoleGuard } from '@/features/auth/RoleGuard'
import { AppShell } from '@/components/layout/AppShell'
import LoginPage from '@/features/auth/LoginPage'

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const VisitsPage = lazy(() => import('@/features/visits/VisitsPage'))
const GuardTodayPage = lazy(() => import('@/features/guard/GuardTodayPage'))
const CheckOutPage = lazy(() => import('@/features/guard/CheckOutPage'))
const RoomTimelinePage = lazy(() => import('@/features/bookings/RoomTimelinePage'))
const UsersPage = lazy(() => import('@/features/admin/UsersPage'))
const RoomsAdminPage = lazy(() => import('@/features/admin/RoomsAdminPage'))
const BadgesPage = lazy(() => import('@/features/admin/BadgesPage'))
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'))
const AuditLogPage = lazy(() => import('@/features/reports/AuditLogPage'))

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 10_000 } },
})

function Home() {
  const { user } = useAuth()
  return user?.role === 'GUARD' ? <Navigate to="/guard" replace /> : <DashboardPage />
}

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="p-6 text-muted-foreground">Loading…</div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            <Route element={<RoleGuard roles={['ADMIN', 'HOST']} />}>
              <Route path="visits" element={<VisitsPage />} />
              <Route path="rooms" element={<RoomTimelinePage />} />
              <Route path="reports" element={<ReportsPage />} />
            </Route>
            <Route element={<RoleGuard roles={['ADMIN', 'GUARD']} />}>
              <Route path="guard" element={<GuardTodayPage />} />
              <Route path="guard/checkout" element={<CheckOutPage />} />
              <Route path="badges" element={<BadgesPage />} />
            </Route>
            <Route element={<RoleGuard roles={['ADMIN']} />}>
              <Route path="admin/users" element={<UsersPage />} />
              <Route path="admin/rooms" element={<RoomsAdminPage />} />
              <Route path="reports/audit" element={<AuditLogPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
            <Toaster richColors position="top-center" />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  )
}
