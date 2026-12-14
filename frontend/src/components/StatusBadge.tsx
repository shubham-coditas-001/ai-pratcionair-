import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { VisitStatus } from '@/lib/types'

const MAP: Record<VisitStatus, { label: string; className: string }> = {
  WALK_IN_PENDING: { label: 'Awaiting approval', className: 'bg-amber-100 text-amber-900 border-amber-200' },
  EXPECTED: { label: 'Expected', className: 'bg-sky-100 text-sky-900 border-sky-200' },
  CHECKED_IN: { label: 'Inside', className: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  CHECKED_OUT: { label: 'Checked out', className: 'bg-muted text-muted-foreground' },
  NO_SHOW: { label: 'No-show', className: 'bg-rose-100 text-rose-900 border-rose-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-muted text-muted-foreground line-through' },
}

export function StatusBadge({ status, className }: { status: VisitStatus; className?: string }) {
  const s = MAP[status]
  return <Badge variant="outline" className={cn(s.className, className)}>{s.label}</Badge>
}
