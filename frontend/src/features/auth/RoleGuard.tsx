import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from './AuthProvider'
import type { Role } from '@/lib/types'

export function RequireAuth() {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="grid h-dvh place-items-center text-muted-foreground">Loading…</div>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  return <Outlet />
}

export function RoleGuard({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role))
    return (
      <div className="flex flex-col items-center gap-2 py-24 text-center">
        <ShieldAlert className="size-10 text-muted-foreground" />
        <h2 className="text-lg font-semibold">403 — Not allowed</h2>
        <p className="text-sm text-muted-foreground">Your role doesn’t have access to this page.</p>
      </div>
    )
  return <Outlet />
}

export const homeFor = (role: Role) => (role === 'GUARD' ? '/guard' : '/')
