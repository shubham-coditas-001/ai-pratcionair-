import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'
import type { Visit } from '@/lib/types'
import { useCheckOut } from './api'

export function CheckOutDialog({ visit, onClose }: { visit: Visit | null; onClose: () => void }) {
  const [returned, setReturned] = useState(true)
  const checkOut = useCheckOut()
  useEffect(() => { if (visit) setReturned(true) }, [visit])

  const submit = async () => {
    if (!visit) return
    try {
      await checkOut.mutateAsync({ id: visit.id, badgeReturned: returned })
      toast.success(`${visit.visitor.name} checked out`, { description: returned ? undefined : `Badge ${visit.badge?.number} marked as not returned` })
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <Dialog open={!!visit} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Check out {visit?.visitor.name}?</DialogTitle>
          <DialogDescription>Badge {visit?.badge?.number ?? '—'}</DialogDescription>
        </DialogHeader>
        <label className="flex min-h-12 items-center gap-3 rounded-lg border p-3 text-base">
          <Checkbox checked={returned} onCheckedChange={(c) => setReturned(c === true)} className="size-6" aria-label="Badge returned" />
          Badge {visit?.badge?.number} returned
        </label>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={onClose}>Back</Button>
          <Button size="lg" className="min-h-12" onClick={submit} disabled={checkOut.isPending}>Confirm check-out</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
