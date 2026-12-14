import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, MoreHorizontal, Pencil, Search, Upload, UserRoundPlus, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { EmptyState, PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { errorMessage } from '@/lib/api'
import { fmtDate, fmtTime, todayYmd } from '@/lib/time'
import type { Visit, VisitStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useVisitAction, useVisits } from './api'
import { VisitFormDialog } from './VisitFormDialog'
import { BulkUploadDialog } from './BulkUploadDialog'

const STATUSES: (VisitStatus | 'ALL')[] = ['ALL', 'WALK_IN_PENDING', 'EXPECTED', 'CHECKED_IN', 'CHECKED_OUT', 'NO_SHOW', 'CANCELLED']

export default function VisitsPage() {
  const [params, setParams] = useSearchParams()
  const [date, setDate] = useState(todayYmd())
  const [status, setStatus] = useState<VisitStatus | 'ALL'>('ALL')
  const [q, setQ] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Visit | undefined>()
  const [bulkOpen, setBulkOpen] = useState(false)
  const [cancelling, setCancelling] = useState<Visit | null>(null)
  const focus = params.get('focus')

  const visits = useVisits({ date: focus ? undefined : date, status: status === 'ALL' ? '' : status, q: q || undefined })
  const action = useVisitAction()

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing(undefined)
      setFormOpen(true)
      params.delete('new')
      setParams(params, { replace: true })
    }
  }, [params, setParams])

  const run = async (id: string, a: 'cancel' | 'complete' | 'approve' | 'reject', msg: string) => {
    try {
      await action.mutateAsync({ id, action: a })
      toast.success(msg)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const list = focus ? visits.data?.filter((v) => v.id === focus) : visits.data
  const pending = list?.filter((v) => v.status === 'WALK_IN_PENDING') ?? []

  return (
    <>
      <PageHeader
        title="Visits"
        description="Pre-register interviewees and track their arrival."
        actions={
          <>
            <Button variant="outline" onClick={() => setBulkOpen(true)}><Upload /> Bulk upload</Button>
            <Button onClick={() => { setEditing(undefined); setFormOpen(true) }}><UserRoundPlus /> New visit</Button>
          </>
        }
      />

      {pending.length > 0 && (
        <Card className="mb-4 gap-3 border-amber-300 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Walk-ins waiting at the gate</p>
          {pending.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3">
              <div>
                <p className="font-medium">{v.visitor.name} <span className="text-sm text-muted-foreground">· {v.visitor.phone}</span></p>
                <p className="text-sm text-muted-foreground">{v.purpose}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => run(v.id, 'reject', 'Walk-in rejected')}><XCircle /> Reject</Button>
                <Button onClick={() => run(v.id, 'approve', 'Approved — guard can issue a badge')}><CheckCircle2 /> Approve</Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {focus ? (
          <Button variant="outline" onClick={() => { params.delete('focus'); setParams(params) }}>Show all visits</Button>
        ) : (
          <>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" aria-label="Date" />
            <Select value={status} onValueChange={(v) => setStatus(v as VisitStatus | 'ALL')}>
              <SelectTrigger className="w-44" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s === 'ALL' ? 'All statuses' : s.replace(/_/g, ' ').toLowerCase()}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or visit ID" className="w-64 pl-8" />
            </div>
          </>
        )}
      </div>

      {visits.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !list?.length ? (
        <EmptyState icon={<Users />} title="No visits" hint={`Nothing scheduled for ${fmtDate(date)}. Register a visitor to send them an invite.`} />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Visitor</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Slot</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>In / Out</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((v) => (
                <TableRow key={v.id} className={cn(focus === v.id && 'bg-sky-50')}>
                  <TableCell>
                    <p className="font-medium">{v.visitor.name}</p>
                    <p className="text-xs text-muted-foreground">{v.code} · {v.visitor.phone}</p>
                  </TableCell>
                  <TableCell className="max-w-56 truncate">
                    {v.purpose}
                    {v.booking && <p className="text-xs text-muted-foreground">Room: {v.booking.roomName}</p>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{fmtTime(v.scheduledStart)} – {fmtTime(v.scheduledEnd)}</TableCell>
                  <TableCell>
                    <StatusBadge status={v.status} />
                    {v.interviewCompletedAt && v.status === 'CHECKED_IN' && <p className="mt-1 text-xs text-muted-foreground">Interview done</p>}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {fmtTime(v.checkInAt)} / {fmtTime(v.checkOutAt)}
                    {v.badge && <p className="text-xs text-muted-foreground">Badge {v.badge.number}</p>}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Actions"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {v.status === 'CHECKED_IN' && !v.interviewCompletedAt && (
                          <DropdownMenuItem onClick={() => run(v.id, 'complete', 'Guard informed the interview is over')}>
                            <CheckCircle2 /> Mark interview completed
                          </DropdownMenuItem>
                        )}
                        {v.status === 'EXPECTED' && (
                          <>
                            <DropdownMenuItem onClick={() => { setEditing(v); setFormOpen(true) }}><Pencil /> Reschedule / edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onClick={() => setCancelling(v)}><XCircle /> Cancel visit</DropdownMenuItem>
                          </>
                        )}
                        {!['EXPECTED', 'CHECKED_IN'].includes(v.status) && <DropdownMenuItem disabled>No actions</DropdownMenuItem>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <VisitFormDialog open={formOpen} onOpenChange={setFormOpen} visit={editing} />
      <BulkUploadDialog open={bulkOpen} onOpenChange={setBulkOpen} />
      <AlertDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel visit for {cancelling?.visitor.name}?</AlertDialogTitle>
            <AlertDialogDescription>The visitor will be emailed and any linked room booking will be released.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={() => cancelling && run(cancelling.id, 'cancel', 'Visit cancelled')}>Cancel visit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
