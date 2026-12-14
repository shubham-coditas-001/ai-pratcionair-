import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PageHeader } from '@/components/PageHeader'
import { api, download, errorMessage } from '@/lib/api'
import { addDays, todayYmd } from '@/lib/time'
import type { LogRow } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'

interface Utilization {
  rooms: { roomId: string; room: string; bookedMinutes: number; utilization: number; bookings: number }[]
  noShows: { total: number; noShow: number; rate: number }
}

export default function ReportsPage() {
  const { hasRole } = useAuth()
  const [from, setFrom] = useState(todayYmd())
  const [to, setTo] = useState(todayYmd())
  const qs = `from=${from}&to=${to}`
  const log = useQuery({ queryKey: ['reports', 'log', from, to], queryFn: () => api<LogRow[]>(`/reports/visitor-log?${qs}`), enabled: from <= to })
  const util = useQuery({
    queryKey: ['reports', 'util', from, to],
    queryFn: () => api<Utilization>(`/reports/room-utilization?${qs}`),
    enabled: hasRole('ADMIN') && from <= to,
  })

  const exportAs = async (format: 'xlsx' | 'pdf') => {
    try {
      await download(`/reports/visitor-log?${qs}&format=${format}`, `visitor-log_${from}_${to}.${format}`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description={hasRole('ADMIN') ? 'Visitor log, room utilization and no-shows.' : 'Your visitors’ log.'}
        actions={
          <>
            <Button variant="outline" onClick={() => exportAs('xlsx')}><FileSpreadsheet /> Excel</Button>
            <Button variant="outline" onClick={() => exportAs('pdf')}><FileText /> PDF</Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-auto" aria-label="From" />
        <span className="text-sm text-muted-foreground">to</span>
        <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-auto" aria-label="To" />
        <Button variant="ghost" onClick={() => { setFrom(addDays(todayYmd(), -6)); setTo(todayYmd()) }}>Last 7 days</Button>
        <Button variant="ghost" onClick={() => { setFrom(addDays(todayYmd(), -29)); setTo(todayYmd()) }}>Last 30 days</Button>
      </div>

      {hasRole('ADMIN') && util.data && (
        <div className="mb-6 grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle className="text-sm">No-show rate</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums">{util.data.noShows.rate}%</p>
              <p className="text-xs text-muted-foreground">{util.data.noShows.noShow} of {util.data.noShows.total} scheduled visits</p>
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-sm">Room utilization (office hours)</CardTitle></CardHeader>
            <CardContent className="grid gap-2">
              {util.data.rooms.map((r) => (
                <div key={r.roomId} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-3 text-sm">
                  <span className="truncate">{r.room}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="meter" aria-valuenow={r.utilization} aria-valuemin={0} aria-valuemax={100} aria-label={`${r.room} utilization`}>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, r.utilization)}%` }} />
                  </div>
                  <span className="text-right tabular-nums">{r.utilization}%</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="py-0">
        {log.isLoading ? (
          <Skeleton className="h-48" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Visit</TableHead><TableHead>Visitor</TableHead><TableHead>Host</TableHead><TableHead>Scheduled</TableHead>
                <TableHead>In</TableHead><TableHead>Out</TableHead><TableHead>Badge</TableHead><TableHead>ID</TableHead><TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {log.data?.length === 0 && (
                <TableRow><TableCell colSpan={9} className="py-10 text-center text-muted-foreground">No visits in this period.</TableCell></TableRow>
              )}
              {log.data?.map((r) => (
                <TableRow key={r.code}>
                  <TableCell className="font-mono text-xs">{r.code}</TableCell>
                  <TableCell><p className="font-medium">{r.visitor}</p><p className="text-xs text-muted-foreground">{r.purpose}</p></TableCell>
                  <TableCell>{r.host}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.scheduled}</TableCell>
                  <TableCell>{r.checkIn || '—'}</TableCell>
                  <TableCell>{r.checkOut || '—'}</TableCell>
                  <TableCell>{r.badge || '—'}</TableCell>
                  <TableCell className="text-xs">{r.idType ? `${r.idType} ${r.idNumber}` : '—'}</TableCell>
                  <TableCell className="text-xs">{r.status.replace(/_/g, ' ').toLowerCase()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  )
}
