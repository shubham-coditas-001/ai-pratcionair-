import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clock3, MoreHorizontal, Pencil, Plus, TimerReset, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge as UIBadge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/PageHeader'
import { ApiError, errorMessage } from '@/lib/api'
import { addDays, fmtDate, fmtTime, hmOf, todayYmd, toUtc } from '@/lib/time'
import type { Booking, Room } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from '@/lib/utils'
import { useBookingAction, useBookings, useRooms, useUpdateBooking } from './api'
import { BookingDialog, type BookingDraft } from './BookingDialog'

const DAY_START = 8 // 08:00
const DAY_END = 21 // 21:00
const SLOT_COUNT = (DAY_END - DAY_START) * 4
const SLOT_PX = 22

/** Column index (0-based, 15-min) of a UTC ISO time within the office day */
export function slotIndex(iso: string) {
  const [h, m] = hmOf(iso).split(':').map(Number)
  return (h - DAY_START) * 4 + Math.floor(m / 15)
}
const slotTime = (i: number) => `${String(DAY_START + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`

export default function RoomTimelinePage() {
  const [params, setParams] = useSearchParams()
  const [date, setDate] = useState(todayYmd())
  const rooms = useRooms()
  const bookings = useBookings(date)
  const action = useBookingAction()
  const update = useUpdateBooking()
  const { user } = useAuth()
  const [dialog, setDialog] = useState<{ draft?: BookingDraft; booking?: Booking } | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [alternatives, setAlternatives] = useState<{ booking: Booking; minutes: number; rooms: Room[] } | null>(null)

  const byRoom = useMemo(() => {
    const m = new Map<string, Booking[]>()
    bookings.data?.forEach((b) => m.set(b.room.id, [...(m.get(b.room.id) ?? []), b]))
    return m
  }, [bookings.data])

  const canEdit = (b: Booking) => user?.role === 'ADMIN' || b.organizer.id === user?.id

  const extend = async (b: Booking, minutes: 15 | 30 | 60) => {
    try {
      await action.mutateAsync({ id: b.id, action: 'extend', minutes })
      toast.success(`Extended by ${minutes} min`)
    } catch (e) {
      const alts = (e as ApiError).details as { alternatives?: Room[] } | undefined
      if (e instanceof ApiError && e.code === 'ROOM_CONFLICT' && alts?.alternatives) setAlternatives({ booking: b, minutes, rooms: alts.alternatives })
      else toast.error(errorMessage(e))
    }
  }

  // Deep link from "meeting ending" notification: /rooms?booking=<id>&extend=1
  useEffect(() => {
    const id = params.get('booking')
    if (!id || !bookings.data) return
    const b = bookings.data.find((x) => x.id === id)
    if (b) document.getElementById(`booking-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (b && params.get('extend')) toast(`Extend “${b.title}”?`, { action: { label: '+30 min', onClick: () => extend(b, 30) } })
    params.delete('booking'); params.delete('extend'); setParams(params, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings.data])

  const moveTo = async (room: Room) => {
    if (!alternatives) return
    const b = alternatives.booking
    const now = Date.now()
    const q = 15 * 60_000
    const start = new Date(Math.max(new Date(b.start).getTime(), Math.floor(now / q) * q))
    const end = new Date(new Date(b.end).getTime() + alternatives.minutes * 60_000)
    try {
      await update.mutateAsync({ id: b.id, roomId: room.id, start, end })
      toast.success(`Moved to ${room.name} until ${fmtTime(end.toISOString())}`)
      setAlternatives(null)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const run = async (b: Booking, a: 'cancel' | 'release', msg: string) => {
    try {
      await action.mutateAsync({ id: b.id, action: a })
      toast.success(msg)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const nowIdx = date === todayYmd() ? slotIndex(new Date().toISOString()) : -1
  const isPastSlot = (i: number) => date < todayYmd() || (date === todayYmd() && toUtc(date, slotTime(i)).getTime() + 15 * 60_000 <= Date.now())

  return (
    <>
      <PageHeader
        title="Meeting rooms"
        description="Click a free slot to book. Your bookings can be extended, edited or released."
        actions={<Button onClick={() => setDialog({ draft: { date, start: '10:00', end: '11:00' } })}><Plus /> Book a room</Button>}
      />
      <div className="mb-4 flex items-center gap-2">
        <Button variant="outline" size="icon-lg" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft /></Button>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" aria-label="Date" />
        <Button variant="outline" size="icon-lg" onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight /></Button>
        <Button variant="ghost" onClick={() => setDate(todayYmd())}>Today</Button>
        <span className="ml-2 hidden text-sm text-muted-foreground sm:inline">{fmtDate(date)}</span>
      </div>

      {rooms.isLoading || bookings.isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto py-0">
          <div style={{ minWidth: 160 + SLOT_COUNT * SLOT_PX }}>
            {/* hour header */}
            <div className="sticky top-0 flex border-b bg-muted/50 text-xs text-muted-foreground">
              <div className="w-40 shrink-0 border-r px-3 py-2 font-medium">Room</div>
              <div className="relative flex-1" style={{ height: 32 }}>
                {Array.from({ length: DAY_END - DAY_START }, (_, h) => (
                  <span key={h} className="absolute top-2 -translate-x-1/2" style={{ left: h * 4 * SLOT_PX }}>{h === 0 ? '' : `${DAY_START + h}:00`}</span>
                ))}
              </div>
            </div>
            {rooms.data?.map((room) => (
              <div key={room.id} className="flex border-b last:border-0">
                <div className="w-40 shrink-0 border-r px-3 py-2">
                  <p className="text-sm font-medium">{room.name}</p>
                  <p className="text-xs text-muted-foreground">Fl {room.floor} · {room.capacity} seats</p>
                  <div className="mt-1 flex flex-wrap gap-1">{room.amenities.map((a) => <UIBadge key={a} variant="secondary" className="px-1.5 text-[10px]">{a}</UIBadge>)}</div>
                </div>
                <div className="relative flex-1" style={{ height: 72 }}>
                  {/* free slots */}
                  <div className="absolute inset-0 flex">
                    {Array.from({ length: SLOT_COUNT }, (_, i) => (
                      <button
                        key={i}
                        aria-label={`Book ${room.name} at ${slotTime(i)}`}
                        disabled={isPastSlot(i)}
                        onClick={() => setDialog({ draft: { roomId: room.id, date, start: slotTime(i), end: slotTime(Math.min(i + 4, SLOT_COUNT)) } })}
                        className={cn('h-full shrink-0 border-r border-dashed border-border/50 hover:bg-sky-100 disabled:cursor-not-allowed disabled:bg-muted/40', i % 4 === 3 && 'border-solid')}
                        style={{ width: SLOT_PX }}
                      />
                    ))}
                  </div>
                  {nowIdx >= 0 && nowIdx < SLOT_COUNT && (
                    <div className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500" style={{ left: nowIdx * SLOT_PX }} />
                  )}
                  {byRoom.get(room.id)?.map((b) => {
                    const s = Math.max(0, slotIndex(b.start))
                    const e = Math.min(SLOT_COUNT, slotIndex(b.end) || SLOT_COUNT)
                    const mine = canEdit(b)
                    return (
                      <div
                        id={`booking-${b.id}`}
                        key={b.id}
                        data-testid="booking-block"
                        className={cn(
                          'absolute top-1.5 bottom-1.5 z-20 flex items-start justify-between gap-1 overflow-hidden rounded-md border px-2 py-1 text-xs shadow-sm',
                          mine ? 'border-primary/30 bg-primary text-primary-foreground' : 'border-border bg-secondary text-secondary-foreground',
                        )}
                        style={{ left: s * SLOT_PX + 2, width: Math.max(1, e - s) * SLOT_PX - 4 }}
                        title={`${b.title} · ${fmtTime(b.start)}–${fmtTime(b.end)} · ${b.organizer.name}`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{b.title}</p>
                          <p className="truncate opacity-80">{fmtTime(b.start)}–{fmtTime(b.end)} · {b.organizer.name}</p>
                        </div>
                        {mine && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon-xs" className="text-inherit hover:bg-white/20" aria-label="Booking actions"><MoreHorizontal /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Extend</DropdownMenuLabel>
                              {([15, 30, 60] as const).map((m) => (
                                <DropdownMenuItem key={m} onClick={() => extend(b, m)}><Clock3 /> +{m} min</DropdownMenuItem>
                              ))}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => setDialog({ booking: b })}><Pencil /> Edit</DropdownMenuItem>
                              {new Date(b.start).getTime() <= Date.now() && (
                                <DropdownMenuItem onClick={() => run(b, 'release', 'Room released')}><TimerReset /> End now (release)</DropdownMenuItem>
                              )}
                              <DropdownMenuItem variant="destructive" onClick={() => setCancelling(b)}><Trash2 /> Cancel</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <BookingDialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} rooms={rooms.data ?? []} draft={dialog?.draft} booking={dialog?.booking} />

      <Dialog open={!!alternatives} onOpenChange={(o) => !o && setAlternatives(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{alternatives?.booking.room.name} is booked right after</DialogTitle>
            <DialogDescription>
              {alternatives?.rooms.length ? `Move “${alternatives.booking.title}” to a free room for the extra ${alternatives.minutes} minutes:` : 'No other room is free for that time.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {alternatives?.rooms.map((r) => (
              <Button key={r.id} variant="outline" className="h-auto justify-between py-3" onClick={() => moveTo(r)}>
                <span className="font-medium">{r.name}</span>
                <span className="text-xs text-muted-foreground">Floor {r.floor} · {r.capacity} seats</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel “{cancelling?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>The room becomes free and attendees are notified.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={() => cancelling && run(cancelling, 'cancel', 'Booking cancelled')}>Cancel booking</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
