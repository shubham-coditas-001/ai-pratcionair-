import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorMessage } from '@/lib/api'
import { hmOf, timeSlots, todayYmd, toUtc, ymdOf } from '@/lib/time'
import type { Visit } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useCreateVisit, useFreeRooms, useHosts, useUpdateVisit } from './api'

export const visitFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required'),
    phone: z.string().trim().regex(/^\+?[0-9 -]{8,15}$/, 'Enter a valid phone number'),
    email: z.union([z.literal(''), z.string().trim().email('Enter a valid email')]),
    purpose: z.string().trim().min(2, 'Purpose is required'),
    date: z.string().min(1, 'Pick a date'),
    start: z.string().min(1),
    end: z.string().min(1),
    hostId: z.string().optional(),
    bookRoom: z.boolean(),
    roomId: z.string().optional(),
  })
  .refine((v) => v.end > v.start, { message: 'End must be after start', path: ['end'] })
  .refine((v) => !v.bookRoom || !!v.roomId, { message: 'Choose a room', path: ['roomId'] })

export type VisitForm = z.infer<typeof visitFormSchema>
const SLOTS = timeSlots('08:00', '21:00')

export function VisitFormDialog({ open, onOpenChange, visit }: { open: boolean; onOpenChange: (o: boolean) => void; visit?: Visit }) {
  const { user } = useAuth()
  const editing = !!visit
  const create = useCreateVisit()
  const update = useUpdateVisit()
  const hosts = useHosts()

  const { register, handleSubmit, watch, setValue, reset, formState } = useForm<VisitForm>({
    resolver: zodResolver(visitFormSchema),
    defaultValues: { name: '', phone: '', email: '', purpose: '', date: todayYmd(), start: '10:00', end: '11:00', bookRoom: false },
  })

  useEffect(() => {
    if (!open) return
    reset(
      visit
        ? {
            name: visit.visitor.name,
            phone: visit.visitor.phone,
            email: visit.visitor.email ?? '',
            purpose: visit.purpose,
            date: ymdOf(visit.scheduledStart),
            start: hmOf(visit.scheduledStart),
            end: hmOf(visit.scheduledEnd),
            bookRoom: false,
          }
        : { name: '', phone: '', email: '', purpose: '', date: todayYmd(), start: '10:00', end: '11:00', bookRoom: false, hostId: user?.id },
    )
  }, [open, visit, reset, user?.id])

  const [date, start, end, bookRoom] = watch(['date', 'start', 'end', 'bookRoom'])
  const startAt = date && start ? toUtc(date, start) : undefined
  const endAt = date && end ? toUtc(date, end) : undefined
  const rooms = useFreeRooms(bookRoom ? startAt : undefined, bookRoom ? endAt : undefined)

  const onSubmit = async (v: VisitForm) => {
    try {
      const scheduledStart = toUtc(v.date, v.start)
      const scheduledEnd = toUtc(v.date, v.end)
      if (editing) {
        await update.mutateAsync({ id: visit!.id, purpose: v.purpose, scheduledStart, scheduledEnd })
        toast.success('Visit updated — visitor notified')
      } else {
        const created = await create.mutateAsync({
          visitor: { name: v.name, phone: v.phone, email: v.email || null },
          purpose: v.purpose,
          scheduledStart,
          scheduledEnd,
          hostId: user?.role === 'ADMIN' ? v.hostId : undefined,
          roomId: v.bookRoom ? v.roomId : undefined,
        })
        toast.success(`Visit ${created.code} created`, { description: v.email ? 'Invite sent by email.' : 'No email given — share the visit ID with the visitor.' })
      }
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const err = formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit visit ${visit!.code}` : 'Register a visitor'}</DialogTitle>
          <DialogDescription>{editing ? 'Rescheduling notifies the visitor by email.' : 'The visitor receives an invite with their visit ID.'}</DialogDescription>
        </DialogHeader>
        <form id="visit-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Visitor name" error={err.name?.message} className="sm:col-span-2">
              <Input {...register('name')} disabled={editing} aria-invalid={!!err.name} placeholder="Full name" />
            </Field>
            <Field label="Phone" error={err.phone?.message}>
              <Input {...register('phone')} disabled={editing} aria-invalid={!!err.phone} inputMode="tel" placeholder="98765 43210" />
            </Field>
            <Field label="Email (for invite)" error={err.email?.message}>
              <Input {...register('email')} disabled={editing} aria-invalid={!!err.email} type="email" placeholder="name@example.com" />
            </Field>
            <Field label="Purpose" error={err.purpose?.message} className="sm:col-span-2">
              <Input {...register('purpose')} aria-invalid={!!err.purpose} placeholder="e.g. Round 2 — Backend Engineer" />
            </Field>
            <Field label="Date" error={err.date?.message} className="sm:col-span-2">
              <Input type="date" min={todayYmd()} {...register('date')} />
            </Field>
            <Field label="From">
              <TimeSelect value={start} onChange={(v) => setValue('start', v, { shouldValidate: true })} />
            </Field>
            <Field label="To" error={err.end?.message}>
              <TimeSelect value={end} onChange={(v) => setValue('end', v, { shouldValidate: true })} />
            </Field>
            {user?.role === 'ADMIN' && !editing && (
              <Field label="Host" className="sm:col-span-2">
                <Select value={watch('hostId')} onValueChange={(v) => setValue('hostId', v)}>
                  <SelectTrigger className="w-full"><SelectValue placeholder="Select host" /></SelectTrigger>
                  <SelectContent>
                    {hosts.data?.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
            )}
          </div>
          {!editing && (
            <div className="grid gap-3 rounded-lg border p-3">
              <label className="flex items-center justify-between gap-2 text-sm font-medium">
                Book a meeting room for this slot
                <Switch checked={bookRoom} onCheckedChange={(c) => setValue('bookRoom', c)} />
              </label>
              {bookRoom && (
                <Field label="Available rooms" error={err.roomId?.message}>
                  <Select value={watch('roomId')} onValueChange={(v) => setValue('roomId', v, { shouldValidate: true })}>
                    <SelectTrigger className="w-full" aria-label="Room">
                      <SelectValue placeholder={rooms.isLoading ? 'Checking…' : rooms.data?.length ? 'Choose a room' : 'No rooms free'} />
                    </SelectTrigger>
                    <SelectContent>
                      {rooms.data?.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name} · floor {r.floor} · {r.capacity} seats</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="visit-form" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Create & send invite'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function Field({ label, error, className, children }: { label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`grid gap-1.5 ${className ?? ''}`}>
      <Label>{label}</Label>
      {children}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

export function TimeSelect({ value, onChange, slots = SLOTS }: { value: string; onChange: (v: string) => void; slots?: string[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-64">
        {slots.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
