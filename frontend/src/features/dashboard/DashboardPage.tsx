import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { AlarmClock, CalendarClock, DoorOpen, LogIn, LogOut, UserRoundCheck, UserRoundPlus } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/PageHeader'
import { api } from '@/lib/api'
import { fmtDate } from '@/lib/time'
import type { Dashboard } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const { user } = useAuth()
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/reports/dashboard'), refetchInterval: 60_000 })

  const cards = [
    { label: 'Expected today', value: data?.expected, icon: LogIn },
    { label: 'Inside now', value: data?.checkedIn, icon: UserRoundCheck },
    { label: 'Checked out today', value: data?.checkedOut, icon: LogOut },
    { label: 'Walk-ins awaiting', value: data?.pendingWalkIns, icon: DoorOpen, warn: (data?.pendingWalkIns ?? 0) > 0 },
    { label: 'Overstays', value: data?.overstays, icon: AlarmClock, warn: (data?.overstays ?? 0) > 0 },
    { label: 'Rooms in use', value: data?.roomsInUse, icon: CalendarClock },
  ]

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.name.split(' ')[0]}`}
        description={fmtDate(new Date())}
        actions={
          <>
            <Button asChild variant="outline"><Link to="/rooms"><CalendarClock /> Book a room</Link></Button>
            <Button asChild><Link to="/visits?new=1"><UserRoundPlus /> New visit</Link></Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <Card key={c.label} className={cn(c.warn && 'border-amber-300 bg-amber-50')}>
            <CardContent className="flex flex-col gap-2">
              <c.icon className="size-4 text-muted-foreground" />
              {isLoading ? <Skeleton className="h-8 w-12" /> : <span className="text-3xl font-semibold tabular-nums">{c.value ?? 0}</span>}
              <span className="text-xs text-muted-foreground">{c.label}</span>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {user?.role === 'HOST' ? 'Counts show your own visitors.' : 'Counts show all visitors.'} You have {data?.myBookingsToday ?? 0} room booking(s) today.
      </p>
    </>
  )
}
