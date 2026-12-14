import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, getAccessToken, tryRefresh } from '@/lib/api'
import type { Notification } from '@/lib/types'

export const notificationsKey = ['notifications']

export function useNotifications() {
  return useQuery({ queryKey: notificationsKey, queryFn: () => api<{ items: Notification[]; unread: number }>('/notifications') })
}

export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationsKey }),
  })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationsKey }),
  })
}

/** NTF-FE-02: SSE stream -> toast + refresh affected lists; reconnects with fresh token */
export function useNotificationStream(enabled: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!enabled) return
    let es: EventSource | null = null
    let retry: ReturnType<typeof setTimeout>
    let closed = false

    const connect = () => {
      const token = getAccessToken()
      if (!token || closed) return
      es = new EventSource(`/api/notifications/stream?access_token=${encodeURIComponent(token)}`)
      es.addEventListener('notification', (ev) => {
        const n = JSON.parse((ev as MessageEvent).data) as Notification
        toast(n.title, { description: n.body })
        qc.invalidateQueries({ queryKey: notificationsKey })
        qc.invalidateQueries({ queryKey: ['visits'] })
        qc.invalidateQueries({ queryKey: ['guard'] })
        qc.invalidateQueries({ queryKey: ['dashboard'] })
      })
      es.onerror = async () => {
        es?.close()
        await tryRefresh()
        retry = setTimeout(connect, 3000)
      }
    }
    connect()
    return () => {
      closed = true
      clearTimeout(retry)
      es?.close()
    }
  }, [enabled, qc])
}
