import { useCallback, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlarmClock, Clock, LogIn, LogOut, QrCode, Search, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { api, errorMessage } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/time'
import type { Visit } from '@/lib/types'
import { cn } from '@/lib/utils'
import { lookupQr, useTodayVisits } from './api'
import { CheckInSheet } from './CheckInSheet'
import { CheckOutDialog } from './CheckOutDialog'
import { WalkInDialog } from './WalkInDialog'
import { QrScannerDialog } from './QrScannerDialog'

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

type Tab = 'expected' | 'inside' | 'done'

export default function GuardTodayPage() {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('expected')
  const [checkingIn, setCheckingIn] = useState<Visit | null>(null)
  const [checkingOut, setCheckingOut] = useState<Visit | null>(null)
  const [walkIn, setWalkIn] = useState(false)
  const [scan, setScan] = useState(false)
  const query = useDebounced(q)
  const visits = useTodayVisits(query)
  const overstays = useQuery({ queryKey: ['guard', 'overstays'], queryFn: () => api<Visit[]>('/guard/overstays'), refetchInterval: 60_000 })
  const overstayIds = new Set(overstays.data?.map((v) => v.id))

  const all = visits.data ?? []
  const groups: Record<Tab, Visit[]> = {
    expected: all.filter((v) => v.status === 'EXPECTED' || v.status === 'WALK_IN_PENDING'),
    inside: all.filter((v) => v.status === 'CHECKED_IN'),
    done: all.filter((v) => v.status === 'CHECKED_OUT' || v.status === 'NO_SHOW'),
  }
  // When searching, jump to the tab that has results
  useEffect(() => {
    if (!query || groups[tab].length) return
    const t = (['expected', 'inside', 'done'] as Tab[]).find((k) => groups[k].length)
    if (t) setTab(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, visits.data])

  const onScan = useCallback(async (text: string) => {
    setScan(false)
    try {
      const v = await lookupQr(text.split('/').pop() ?? text)
      if (v.status === 'EXPECTED') setCheckingIn(v)
      else if (v.status === 'CHECKED_IN') setCheckingOut(v)
      else toast.warning(`${v.visitor.name}: ${v.status.replace(/_/g, ' ').toLowerCase()}`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }, [])

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Today’s visitors</h1>
          <p className="text-sm text-muted-foreground">{fmtDate(new Date())}</p>
        </div>
        <div className="flex gap-2">
          <Button size="lg" variant="outline" className="min-h-12" onClick={() => setScan(true)}><QrCode className="size-5" /> Scan QR</Button>
          <Button size="lg" variant="outline" className="min-h-12" onClick={() => setWalkIn(true)}><UserPlus className="size-5" /> Walk-in</Button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone or visit ID"
          className="h-14 pl-11 text-lg"
          aria-label="Search visitors"
        />
      </div>

      {overstays.data && overstays.data.length > 0 && (
        <Card className="flex-row items-center gap-3 border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
          <AlarmClock className="size-5 shrink-0" />
          <span className="text-sm">
            <b>{overstays.data.length} overstay{overstays.data.length > 1 ? 's' : ''}:</b> {overstays.data.map((v) => v.visitor.name).join(', ')}
          </span>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="h-12 w-full">
          <TabsTrigger value="expected" className="text-base">Expected ({groups.expected.length})</TabsTrigger>
          <TabsTrigger value="inside" className="text-base">Inside ({groups.inside.length})</TabsTrigger>
          <TabsTrigger value="done" className="text-base">Done ({groups.done.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {visits.isLoading ? (
        <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : groups[tab].length === 0 ? (
        <EmptyState icon={<Users />} title={q ? 'No match' : 'Nobody here yet'} hint={q ? 'Try the phone number or visit ID, or register a walk-in.' : undefined} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {groups[tab].map((v) => (
            <Card key={v.id} className={cn('gap-3 p-4', overstayIds.has(v.id) && 'border-amber-400')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">{v.visitor.name}</p>
                  <p className="text-sm text-muted-foreground">{v.code} · {v.visitor.phone}</p>
                </div>
                <StatusBadge status={v.status} />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Clock className="size-4" /> {fmtTime(v.scheduledStart)} – {fmtTime(v.scheduledEnd)}</span>
                <span>Host: <b className="text-foreground">{v.host.name}</b></span>
                {v.badge && <span>Badge <b className="text-foreground">{v.badge.number}</b></span>}
                {v.checkInAt && <span>In {fmtTime(v.checkInAt)}</span>}
                {v.checkOutAt && <span>Out {fmtTime(v.checkOutAt)}</span>}
              </div>
              {v.interviewCompletedAt && v.status === 'CHECKED_IN' && (
                <p className="rounded-md bg-sky-50 px-2 py-1 text-sm text-sky-900">Host marked interview completed — visitor should be leaving.</p>
              )}
              {v.status === 'EXPECTED' && (
                <Button size="lg" className="min-h-12 text-base" onClick={() => setCheckingIn(v)}><LogIn className="size-5" /> Check in</Button>
              )}
              {v.status === 'WALK_IN_PENDING' && <p className="text-sm text-amber-800">Waiting for {v.host.name} to approve…</p>}
              {v.status === 'CHECKED_IN' && (
                <Button size="lg" variant="secondary" className="min-h-12 text-base" onClick={() => setCheckingOut(v)}><LogOut className="size-5" /> Check out</Button>
              )}
            </Card>
          ))}
        </div>
      )}

      <CheckInSheet visit={checkingIn} onClose={() => setCheckingIn(null)} />
      <CheckOutDialog visit={checkingOut} onClose={() => setCheckingOut(null)} />
      <WalkInDialog open={walkIn} onOpenChange={setWalkIn} />
      <QrScannerDialog open={scan} onOpenChange={setScan} onScan={onScan} />
    </div>
  )
}
