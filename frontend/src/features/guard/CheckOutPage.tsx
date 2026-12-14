import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage } from '@/lib/api'
import { fmtTime } from '@/lib/time'
import type { Visit } from '@/lib/types'
import { useCheckOut } from './api'

/** FR-11: fast exit — type the badge number */
export default function CheckOutPage() {
  const [badge, setBadge] = useState('')
  const [returned, setReturned] = useState(true)
  const [last, setLast] = useState<Visit | null>(null)
  const checkOut = useCheckOut()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const v = await checkOut.mutateAsync({ badgeNumber: badge.trim(), badgeReturned: returned })
      setLast(v)
      toast.success(`${v.visitor.name} checked out`)
      setBadge('')
      setReturned(true)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="mx-auto grid max-w-md gap-4">
      <h1 className="text-2xl font-semibold">Check-out by badge</h1>
      <Card className="p-5">
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="badge">Badge number</Label>
            <Input id="badge" autoFocus value={badge} onChange={(e) => setBadge(e.target.value.toUpperCase())} placeholder="e.g. B-007" className="h-14 text-2xl font-semibold tracking-wider" />
          </div>
          <label className="flex min-h-12 items-center gap-3 rounded-lg border p-3 text-base">
            <Checkbox checked={returned} onCheckedChange={(c) => setReturned(c === true)} className="size-6" />
            Badge returned
          </label>
          <Button size="lg" className="min-h-12 text-base" disabled={!badge.trim() || checkOut.isPending}><LogOut className="size-5" /> Check out</Button>
        </form>
      </Card>
      {last && (
        <Card className="p-4 text-sm">
          Last: <b>{last.visitor.name}</b> — in {fmtTime(last.checkInAt)}, out {fmtTime(last.checkOutAt)}
        </Card>
      )}
    </div>
  )
}
