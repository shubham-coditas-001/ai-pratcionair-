import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorMessage } from '@/lib/api'
import { Field } from '@/features/visits/VisitFormDialog'
import { useHosts } from '@/features/visits/api'
import { useWalkIn } from './api'

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  phone: z.string().trim().regex(/^\+?[0-9 -]{8,15}$/, 'Enter a valid phone number'),
  purpose: z.string().trim().min(2, 'Purpose is required'),
  hostId: z.string().min(1, 'Choose who they are meeting'),
})
type Form = z.infer<typeof schema>

export function WalkInDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const hosts = useHosts()
  const walkIn = useWalkIn()
  const { register, handleSubmit, setValue, watch, reset, formState } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { name: '', phone: '', purpose: 'Interview', hostId: '' } })

  const onSubmit = async (v: Form) => {
    try {
      await walkIn.mutateAsync({ visitor: { name: v.name, phone: v.phone }, purpose: v.purpose, hostId: v.hostId })
      toast.success('Sent to host for approval', { description: 'You’ll be notified when they respond.' })
      reset()
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const err = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Walk-in visitor</DialogTitle>
          <DialogDescription>The host must approve before a badge can be issued.</DialogDescription>
        </DialogHeader>
        <form id="walkin" className="grid gap-3" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Visitor name" error={err.name?.message}><Input className="h-11" {...register('name')} /></Field>
          <Field label="Phone" error={err.phone?.message}><Input className="h-11" inputMode="tel" {...register('phone')} /></Field>
          <Field label="Purpose" error={err.purpose?.message}><Input className="h-11" {...register('purpose')} /></Field>
          <Field label="Meeting" error={err.hostId?.message}>
            <Select value={watch('hostId')} onValueChange={(v) => setValue('hostId', v, { shouldValidate: true })}>
              <SelectTrigger className="h-11 w-full"><SelectValue placeholder="Select host" /></SelectTrigger>
              <SelectContent>{hosts.data?.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="lg" type="submit" form="walkin" disabled={formState.isSubmitting}>Request approval</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
