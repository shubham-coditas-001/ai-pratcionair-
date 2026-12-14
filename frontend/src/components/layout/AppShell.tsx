import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { BarChart3, CalendarClock, DoorOpen, IdCard, LayoutDashboard, LogOut, Menu, ScrollText, ShieldCheck, UserRoundPlus, Users, Warehouse } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/AuthProvider'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { useNotificationStream } from '@/features/notifications/useNotifications'
import { cn } from '@/lib/utils'
import type { Role } from '@/lib/types'

const NAV: { to: string; label: string; icon: typeof Users; roles: Role[] }[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'HOST'] },
  { to: '/visits', label: 'Visits', icon: UserRoundPlus, roles: ['ADMIN', 'HOST'] },
  { to: '/rooms', label: 'Rooms', icon: CalendarClock, roles: ['ADMIN', 'HOST'] },
  { to: '/guard', label: 'Gate desk', icon: ShieldCheck, roles: ['ADMIN', 'GUARD'] },
  { to: '/guard/checkout', label: 'Check-out', icon: LogOut, roles: ['GUARD'] },
  { to: '/badges', label: 'Badges', icon: IdCard, roles: ['ADMIN', 'GUARD'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN', 'HOST'] },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['ADMIN'] },
  { to: '/admin/rooms', label: 'Manage rooms', icon: Warehouse, roles: ['ADMIN'] },
  { to: '/reports/audit', label: 'Audit log', icon: ScrollText, roles: ['ADMIN'] },
]

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth()
  return (
    <nav className="grid gap-1">
      {NAV.filter((n) => user && n.roles.includes(user.role)).map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === '/' || n.to === '/guard' || n.to === '/reports'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              isActive && 'bg-muted text-foreground',
            )
          }
        >
          <n.icon className="size-4" />
          {n.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  useNotificationStream(!!user)
  const isGuard = user?.role === 'GUARD'

  return (
    <div className={cn('flex min-h-dvh', isGuard && 'text-[17px]')}>
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar p-4 lg:flex">
        <Brand />
        <div className="mt-6 flex-1">
          <NavItems />
        </div>
        <UserCard />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-64 flex-col p-4">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Brand />
              <div className="mt-6 flex-1">
                <NavItems onNavigate={() => setOpen(false)} />
              </div>
              <UserCard />
            </SheetContent>
          </Sheet>
          <div className="lg:hidden"><Brand compact /></div>
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <Button variant="ghost" size="icon-lg" onClick={logout} aria-label="Sign out" className="lg:hidden">
              <LogOut className="size-5" />
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2 font-semibold">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><DoorOpen className="size-4" /></span>
      {!compact && <span>GateKeeper</span>}
    </div>
  )
}

function UserCard() {
  const { user, logout } = useAuth()
  if (!user) return null
  return (
    <div className="flex items-center gap-2 rounded-lg border p-2">
      <div className="grid size-8 place-items-center rounded-full bg-muted text-xs font-semibold">
        {user.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="text-xs text-muted-foreground capitalize">{user.role.toLowerCase()}</p>
      </div>
      <Button variant="ghost" size="icon-sm" onClick={logout} aria-label="Sign out"><LogOut /></Button>
    </div>
  )
}
