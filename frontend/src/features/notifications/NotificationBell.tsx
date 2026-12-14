import { Bell, CheckCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useMarkAllRead, useMarkRead, useNotifications } from './useNotifications'

export function NotificationBell() {
  const { data } = useNotifications()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()
  const navigate = useNavigate()
  const unread = data?.unread ?? 0

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
          <Bell className="size-5" />
          {unread > 0 && (
            <span data-testid="unread-count" className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <Button variant="ghost" size="xs" onClick={() => markAll.mutate()}>
              <CheckCheck /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {!data?.items.length && <p className="p-6 text-center text-sm text-muted-foreground">You’re all caught up.</p>}
          {data?.items.map((n) => (
            <button
              key={n.id}
              className={cn('flex w-full flex-col gap-0.5 border-b px-3 py-2.5 text-left last:border-0 hover:bg-muted', !n.readAt && 'bg-sky-50')}
              onClick={() => {
                if (!n.readAt) markRead.mutate(n.id)
                if (n.link) navigate(n.link)
              }}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                {!n.readAt && <span className="size-2 rounded-full bg-sky-500" />}
                {n.title}
              </span>
              <span className="text-xs text-muted-foreground">{n.body}</span>
              <span className="text-[11px] text-muted-foreground">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
