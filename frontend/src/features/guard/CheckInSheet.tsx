import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BadgeCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/lib/api'
import { fmtTime } from '@/lib/time'
import type { Visit } from '@/lib/types'
import { ID_TYPES, useCheckIn, useSuggestedBadge } from './api'

/** NFR-1: one screen — pick ID type (tap), type number, badge pre-filled, confirm */
export function CheckInSheet({ visit, onClose }: { visit: Visit | null; onClose: () => void }) {
  const [idType, setIdType] = useState<string>('')
  const [idNumber, setIdNumber] = useState('')
  const [badge, setBadge] = useState('')
  const suggestion = useSuggestedBadge(!!visit)
  const checkIn = useCheckIn()

  useEffect(() => {
    if (visit) { setIdType(''); setIdNumber(''); setBadge('') }
  }, [visit])
  useEffect(() => {
    if (suggestion.data && !badge) setBadge(suggestion.data.number)
  }, [suggestion.data, badge])

  const canSubmit = !!idType && idNumber.trim().length >= 4 && !!badge && !checkIn.isPending

  const submit = async () => {
    if (!visit) return
    try {
      const v = await checkIn.mutateAsync({ id: visit.id, idType, idNumber: idNumber.trim(), badgeNumber: badge.trim() })
      toast.success(`${v.visitor.name} checked in — badge ${v.badge?.number}`, { description: `${v.host.name} has been notified.` })
      onClose()
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <Sheet open={!!visit} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="text-xl">Check in {visit?.visitor.name}</SheetTitle>
          <SheetDescription>
            {visit?.code} · meeting {visit?.host.name} · {fmtTime(visit?.scheduledStart)}
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 overflow-y-auto px-4 pb-4">
          <div className="grid gap-2">
            <Label>ID proof</Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="ID type">
              {ID_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={idType === t.value}
                  onClick={() => setIdType(t.value)}
                  className={cn(
                    'min-h-12 rounded-lg border px-3 text-left text-base font-medium transition-colors',
                    idType === t.value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="idNumber">ID number</Label>
            <Input id="idNumber" value={idNumber} onChange={(e) => setIdNumber(e.target.value.toUpperCase())} className="h-12 text-lg tracking-wider" autoComplete="off" placeholder="Stored encrypted, shown masked" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="badge">Badge number</Label>
            <Input id="badge" value={badge} onChange={(e) => setBadge(e.target.value.toUpperCase())} className="h-12 text-lg font-semibold" />
            <p className="text-xs text-muted-foreground">
              {suggestion.isLoading ? 'Finding a free badge…' : suggestion.data ? 'Next free badge suggested — change it if you hand out a different one.' : 'No free badges left!'}
            </p>
          </div>
        </div>
        <SheetFooter className="border-t">
          <Button size="lg" className="min-h-12 text-base" onClick={submit} disabled={!canSubmit}>
            <BadgeCheck className="size-5" /> {checkIn.isPending ? 'Checking in…' : 'Confirm check-in'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
