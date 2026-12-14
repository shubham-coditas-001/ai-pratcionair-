import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Room, UserRef, Visit, VisitStatus } from '@/lib/types'

export interface VisitInput {
  visitor: { name: string; phone: string; email?: string | null }
  purpose: string
  scheduledStart: Date
  scheduledEnd: Date
  hostId?: string
  roomId?: string
}

export function useVisits(filter: { date?: string; status?: VisitStatus | ''; q?: string }) {
  const params = new URLSearchParams()
  if (filter.date) params.set('date', filter.date)
  if (filter.status) params.set('status', filter.status)
  if (filter.q) params.set('q', filter.q)
  return useQuery({ queryKey: ['visits', filter], queryFn: () => api<Visit[]>(`/visits?${params}`) })
}

export function useHosts() {
  return useQuery({ queryKey: ['hosts'], queryFn: () => api<UserRef[]>('/users/hosts'), staleTime: 5 * 60_000 })
}

export function useFreeRooms(start?: Date, end?: Date) {
  const enabled = !!start && !!end && end > start
  return useQuery({
    queryKey: ['rooms', 'availability', start?.toISOString(), end?.toISOString()],
    queryFn: () => api<Room[]>(`/rooms/availability?start=${start!.toISOString()}&end=${end!.toISOString()}`),
    enabled,
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['visits'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['bookings'] })
  }
}

export function useCreateVisit() {
  const inv = useInvalidate()
  return useMutation({ mutationFn: (v: VisitInput) => api<Visit>('/visits', { method: 'POST', body: v }), onSuccess: inv })
}

export function useUpdateVisit() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; purpose?: string; scheduledStart?: Date; scheduledEnd?: Date }) =>
      api<Visit>(`/visits/${id}`, { method: 'PATCH', body }),
    onSuccess: inv,
  })
}

export function useVisitAction() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'cancel' | 'complete' | 'approve' | 'reject' }) =>
      api<Visit>(`/visits/${id}/${action}`, { method: 'POST' }),
    onSuccess: inv,
  })
}

export function useBulkUpload() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return api<{ created: number; failed: number; errors: { row: number; message: string }[] }>('/visits/bulk', { method: 'POST', body: fd })
    },
    onSuccess: inv,
  })
}
