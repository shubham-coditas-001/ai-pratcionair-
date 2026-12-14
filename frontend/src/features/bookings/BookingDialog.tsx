import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorMessage } from '@/lib/api'
import { hmOf, toUtc, ymdOf } from '@/lib/time'
import type { Booking, Room } from '@/lib/types'
import { Field, TimeSelect } from '@/features/visits/VisitFormDialog'
import { useCreateBooking, useUpdateBooking } from './api'

const schema = z
  .object({
    roomId: z.string().min(1, 'Choose a room'),
    title: z.string().trim().min(1, 'Title is required').max(120),
    date: z.string().min(1),
    start: z.string(),
    end: z.string(),
    attendees: z.string().refine(
      (s) => s.split(/[\s,;]+/).filter(Boolean).every((e) => z.string().email().safeParse(e).success),
      'Use comma-separated email addresses',
    ),
  })
  .refine((v) => v.end > v.start, { message: 'End must be after start', path: ['end'] })
type Form = z.infer<typeof schema>

export interface BookingDraft { roomId?: string; date: string; start: string; end: string }

export function BookingDialog({
  open, onOpenChange, rooms, draft, booking,
}: { open: boolean; onOpenChange: (o: boolean) => void; rooms: Room[]; draft?: BookingDraft; booking?: Booking }) {
  const create = useCreateBooking()
  const update = useUpdateBooking()
  const { register, handleSubmit, watch, setValue, reset, formState } = useForm<Form>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!open) return
    if (booking)
      reset({ roomId: booking.room.id, title: booking.title, date: ymdOf(booking.start), start: hmOf(booking.start), end: hmOf(booking.end), attendees: booking.attendees.join(', ') })
    else reset({ roomId: draft?.roomId ?? '', title: '', date: draft?.date ?? '', start: draft?.start ?? '10:00', end: draft?.end ?? '11:00', attendees: '' })
  }, [open, booking, draft, reset])

  const onSubmit = async (v: Form) => {
    const body = {
      roomId: v.roomId,
      title: v.title,
      start: toUtc(v.date, v.start),
      end: toUtc(v.date, v.end),
      attendees: v.attendees.split(/[\s,;]+/).filter(Boolean),
    }
    try {
      if (booking) {
        await update.mutateAsync({ id: booking.id, ...body })
        toast.success('Booking updated — attendees notified')
      } else {
        await create.mutateAsync(body)
        toast.success('Room booked')
      }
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
          <DialogTitle>{booking ? 'Edit booking' : 'Book a room'}</DialogTitle>
          <DialogDescription>Times are in office time, in 15-minute steps.</DialogDescription>
        </DialogHeader>
        <form id="booking-form" className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Title" error={err.title?.message} className="sm:col-span-2">
            <Input {...register('title')} placeholder="e.g. Panel interview" autoFocus />
          </Field>
          <Field label="Room" error={err.roomId?.message} className="sm:col-span-2">
            <Select value={watch('roomId')} onValueChange={(v) => setValue('roomId', v, { shouldValidate: true })}>
              <SelectTrigger className="w-full" aria-label="Room"><SelectValue placeholder="Choose a room" /></SelectTrigger>
              <SelectContent>
                {rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name} · floor {r.floor} · {r.capacity} seats</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date" className="sm:col-span-2"><Input type="date" {...register('date')} /></Field>
          <Field label="From"><TimeSelect value={watch('start')} onChange={(v) => setValue('start', v, { shouldValidate: true })} /></Field>
          <Field label="To" error={err.end?.message}><TimeSelect value={watch('end')} onChange={(v) => setValue('end', v, { shouldValidate: true })} /></Field>
          <Field label="Attendees (emails)" error={err.attendees?.message} className="sm:col-span-2">
            <Textarea rows={2} {...register('attendees')} placeholder="a@company.com, b@company.com" />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="booking-form" disabled={formState.isSubmitting}>{booking ? 'Save' : 'Book'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
