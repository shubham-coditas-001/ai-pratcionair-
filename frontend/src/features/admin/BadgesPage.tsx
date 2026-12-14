import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge as UIBadge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PageHeader } from '@/components/PageHeader'
import { api, errorMessage } from '@/lib/api'
import { fmtDateTime } from '@/lib/time'
import type { Badge } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { Field } from '@/features/visits/VisitFormDialog'
import { cn } from '@/lib/utils'

type Filter = 'ALL' | 'AVAILABLE' | 'ISSUED' | 'UNRETURNED' | 'LOST'
const STATUS_CLASS: Record<Badge['status'], string> = {
  AVAILABLE: 'bg-emerald-100 text-emerald-900',
  ISSUED: 'bg-sky-100 text-sky-900',
  LOST: 'bg-rose-100 text-rose-900',
}

/** FR-14 + BG-1 */
export default function BadgesPage() {
  const qc = useQueryClient()
  const { hasRole } = useAuth()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [adding, setAdding] = useState(false)
  const [range, setRange] = useState({ prefix: 'B-', from: 1, to: 20 })
  const badges = useQuery({ queryKey: ['badges'], queryFn: () => api<Badge[]>('/badges') })
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'AVAILABLE' | 'LOST' }) => api(`/badges/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['badges'] }),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const create = useMutation({
    mutationFn: () => api<{ created: number; skipped: number }>('/badges', { method: 'POST', body: { ...range, pad: 3 } }),
    onSuccess: (r) => {
      toast.success(`${r.created} badges added${r.skipped ? `, ${r.skipped} already existed` : ''}`)
      setAdding(false)
      qc.invalidateQueries({ queryKey: ['badges'] })
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const all = badges.data ?? []
  const shown = all.filter((b) =>
    filter === 'ALL' ? true : filter === 'UNRETURNED' ? b.unreturned : b.status === filter,
  )
  const count = (f: Filter) => (f === 'ALL' ? all.length : f === 'UNRETURNED' ? all.filter((b) => b.unreturned).length : all.filter((b) => b.status === f).length)

  return (
    <>
      <PageHeader title="Badges" description="Track issued, unreturned and lost visitor badges." actions={hasRole('ADMIN') && <Button onClick={() => setAdding(true)}><Plus /> Add badges</Button>} />
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="mb-4">
        <TabsList>
          {(['ALL', 'AVAILABLE', 'ISSUED', 'UNRETURNED', 'LOST'] as Filter[]).map((f) => (
            <TabsTrigger key={f} value={f} className={cn(f === 'UNRETURNED' && count(f) > 0 && 'text-rose-700')}>
              {f.charAt(0) + f.slice(1).toLowerCase()} ({count(f)})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Badge</TableHead><TableHead>Status</TableHead><TableHead>Holder</TableHead><TableHead className="w-10" /></TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((b) => (
              <TableRow key={b.id}>
                <TableCell className="font-semibold">{b.number}</TableCell>
                <TableCell>
                  <UIBadge variant="outline" className={STATUS_CLASS[b.status]}>{b.status.toLowerCase()}</UIBadge>
                  {b.unreturned && <UIBadge variant="destructive" className="ml-1">not returned</UIBadge>}
                </TableCell>
                <TableCell className="text-sm">
                  {b.holder ? (
                    <>{b.holder.visitorName} <span className="text-muted-foreground">· in {fmtDateTime(b.holder.checkInAt)}{b.holder.checkOutAt && `, left ${fmtDateTime(b.holder.checkOutAt)}`}</span></>
                  ) : '—'}
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${b.number}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {b.status !== 'AVAILABLE' && <DropdownMenuItem onClick={() => setStatus.mutate({ id: b.id, status: 'AVAILABLE' })}>Mark returned / available</DropdownMenuItem>}
                      {b.status !== 'LOST' && <DropdownMenuItem variant="destructive" onClick={() => setStatus.mutate({ id: b.id, status: 'LOST' })}>Mark lost</DropdownMenuItem>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add badges</DialogTitle>
            <DialogDescription>Creates {range.prefix}{String(range.from).padStart(3, '0')} … {range.prefix}{String(range.to).padStart(3, '0')}. Existing numbers are skipped.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Prefix"><Input value={range.prefix} onChange={(e) => setRange({ ...range, prefix: e.target.value })} /></Field>
            <Field label="From"><Input type="number" min={1} value={range.from} onChange={(e) => setRange({ ...range, from: Number(e.target.value) })} /></Field>
            <Field label="To"><Input type="number" min={1} value={range.to} onChange={(e) => setRange({ ...range, to: Number(e.target.value) })} /></Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
            <Button onClick={() => create.mutate()} disabled={create.isPending || range.to < range.from}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
