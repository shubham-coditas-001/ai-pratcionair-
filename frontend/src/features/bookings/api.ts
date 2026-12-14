import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Booking, Room } from '@/lib/types'

export const useRooms = (all = false) =>
  useQuery({ queryKey: ['rooms', { all }], queryFn: () => api<Room[]>(`/rooms${all ? '?all=true' : ''}`) })

export const useBookings = (date: string) =>
  useQuery({ queryKey: ['bookings', date], queryFn: () => api<Booking[]>(`/bookings?date=${date}`), refetchInterval: 60_000 })

export interface BookingInput { roomId: string; title: string; start: Date; end: Date; attendees: string[] }

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['bookings'] })
    qc.invalidateQueries({ queryKey: ['rooms', 'availability'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useCreateBooking() {
  const inv = useInvalidate()
  return useMutation({ mutationFn: (b: BookingInput) => api<Booking>('/bookings', { method: 'POST', body: b }), onSuccess: inv })
}

export function useUpdateBooking() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...b }: Partial<BookingInput> & { id: string }) => api<Booking>(`/bookings/${id}`, { method: 'PATCH', body: b }),
    onSuccess: inv,
  })
}

export function useBookingAction() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: ({ id, action, minutes }: { id: string; action: 'extend' | 'cancel' | 'release'; minutes?: 15 | 30 | 60 }) =>
      api<Booking>(`/bookings/${id}/${action}`, { method: 'POST', body: action === 'extend' ? { minutes } : undefined }),
    onSuccess: inv,
  })
}
