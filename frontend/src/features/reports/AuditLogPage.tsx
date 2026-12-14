import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PageHeader } from '@/components/PageHeader'
import { api } from '@/lib/api'
import { addDays, fmtDateTime, todayYmd } from '@/lib/time'
import type { AuditItem } from '@/lib/types'

const ENTITIES = ['ALL', 'Visit', 'Booking', 'Room', 'Badge', 'User']
const show = (v: unknown) => (v === null || v === undefined ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v))

/** FR-28: append-only, read-only view */
export default function AuditLogPage() {
  const [entity, setEntity] = useState('ALL')
  const [from, setFrom] = useState(addDays(todayYmd(), -6))
  const [to, setTo] = useState(todayYmd())
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ from, to, page: String(page) })
  if (entity !== 'ALL') params.set('entity', entity)
  const logs = useQuery({
    queryKey: ['audit', entity, from, to, page],
    queryFn: () => api<{ items: AuditItem[]; total: number; page: number; pageSize: number }>(`/reports/audit-logs?${params}`),
  })
  const pages = logs.data ? Math.max(1, Math.ceil(logs.data.total / logs.data.pageSize)) : 1

  return (
    <>
      <PageHeader title="Audit log" description="Who changed what, and when." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select value={entity} onValueChange={(v) => { setEntity(v); setPage(1) }}>
          <SelectTrigger className="w-36" aria-label="Entity"><SelectValue /></SelectTrigger>
          <SelectContent>{ENTITIES.map((e) => <SelectItem key={e} value={e}>{e === 'ALL' ? 'All entities' : e}</SelectItem>)}</SelectContent>
        </Select>
        <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className="w-auto" aria-label="From" />
        <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} className="w-auto" aria-label="To" />
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow><TableHead>When</TableHead><TableHead>Who</TableHead><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>Changes</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {logs.data?.items.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No changes in this period.</TableCell></TableRow>}
            {logs.data?.items.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</TableCell>
                <TableCell>{l.actorName ?? 'system'}</TableCell>
                <TableCell className="font-mono text-xs">{l.action}</TableCell>
                <TableCell className="text-xs">{l.entity}<br /><span className="text-muted-foreground">{l.entityId.slice(0, 8)}</span></TableCell>
                <TableCell className="max-w-md text-xs whitespace-normal">
                  {l.diff && Object.entries(l.diff).map(([k, d]) => (
                    <div key={k}><b>{k}</b>: {show(d.from)} → {show(d.to)}</div>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <div className="mt-3 flex items-center justify-end gap-2 text-sm">
        <span className="text-muted-foreground">Page {page} of {pages}</span>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
      </div>
    </>
  )
}
