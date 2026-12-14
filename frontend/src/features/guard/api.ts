import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Visit } from '@/lib/types'

export const ID_TYPES = [
  { value: 'AADHAAR', label: 'Aadhaar' },
  { value: 'PAN', label: 'PAN card' },
  { value: 'DRIVING_LICENSE', label: 'Driving licence' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'VOTER_ID', label: 'Voter ID' },
  { value: 'OTHER', label: 'Other' },
]

export function useTodayVisits(q: string) {
  return useQuery({
    queryKey: ['guard', 'today', q],
    queryFn: () => api<Visit[]>(`/guard/visits/today${q ? `?q=${encodeURIComponent(q)}` : ''}`),
    refetchInterval: 30_000,
    placeholderData: (prev) => prev,
  })
}

export function useSuggestedBadge(enabled: boolean) {
  return useQuery({ queryKey: ['guard', 'badge-suggest'], queryFn: () => api<{ id: string; number: string } | null>('/guard/badges/suggest'), enabled, staleTime: 0 })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['guard'] })
    qc.invalidateQueries({ queryKey: ['badges'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

export function useCheckIn() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; idType: string; idNumber: string; badgeNumber?: string }) =>
      api<Visit>(`/guard/visits/${id}/check-in`, { method: 'POST', body }),
    onSuccess: inv,
  })
}

export function useCheckOut() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: (p: { id?: string; badgeNumber?: string; badgeReturned: boolean }) =>
      p.id
        ? api<Visit>(`/guard/visits/${p.id}/check-out`, { method: 'POST', body: { badgeReturned: p.badgeReturned } })
        : api<Visit>('/guard/check-out', { method: 'POST', body: { badgeNumber: p.badgeNumber, badgeReturned: p.badgeReturned } }),
    onSuccess: inv,
  })
}

export function useWalkIn() {
  const inv = useInvalidate()
  return useMutation({
    mutationFn: (body: { visitor: { name: string; phone: string }; purpose: string; hostId: string }) =>
      api<Visit>('/guard/walk-ins', { method: 'POST', body }),
    onSuccess: inv,
  })
}

export const lookupQr = (token: string) => api<Visit>(`/guard/visits/by-qr/${encodeURIComponent(token)}`)
