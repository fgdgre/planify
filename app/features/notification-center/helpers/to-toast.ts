import { describeRecurrence } from '@shared/lib/recurrence'
import type { Toast } from '@shared/lib/toast'
import type { AppNotification } from '@shared/types/notification'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const eventStartFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

type Look = { color: NonNullable<Toast['color']>; icon: string; label?: string; opensEvent?: boolean }

const LOOKS: Record<string, Look> = {
  event_created: { color: 'success', icon: 'lucide:calendar-plus', label: 'New event', opensEvent: true },
  event_invited: { color: 'success', icon: 'lucide:mail-plus', label: 'Invitation', opensEvent: true },
  event_cancelled: { color: 'error', icon: 'lucide:calendar-x', label: 'Cancelled', opensEvent: true },
  event_deleted: { color: 'error', icon: 'lucide:trash-2', label: 'Deleted' },
  event_reminder: { color: 'info', icon: 'lucide:alarm-clock', label: 'Reminder', opensEvent: true },
  account_connected: { color: 'info', icon: 'lucide:link' },
  account_disconnected: { color: 'info', icon: 'lucide:unlink' },
  preferences_updated: { color: 'info', icon: 'lucide:settings' },
}

const FALLBACK: Look = { color: 'info', icon: 'lucide:bell' }

export const notificationLook = (notification: AppNotification): Look => LOOKS[notification.type] ?? FALLBACK

export const opensEvent = (notification: AppNotification) =>
  Boolean(notificationLook(notification).opensEvent && notification.calendar_event_id)

const occurrencesLabel = (notification: AppNotification) => {
  if (!notification.recurring_event_id || notification.occurrence_count === null) return null

  return notification.occurrence_count > 1 ? `${notification.occurrence_count} occurrences` : 'One occurrence'
}

const startLabel = (notification: AppNotification) => {
  if (!notification.event_start_at) return null

  const coversSeveral = (notification.occurrence_count ?? 0) > 1
  return `${coversSeveral ? 'From' : 'Starts'} ${eventStartFormat.format(new Date(notification.event_start_at))}`
}

const describe = (notification: AppNotification, look: Look) => {
  const parts = [
    look.label,
    occurrencesLabel(notification),
    notification.recurring_event_id ? describeRecurrence(notification.recurrence_rule) : null,
    startLabel(notification),
    notification.description,
  ].filter(Boolean)

  return parts.length ? parts.join(' · ') : undefined
}

export const toNotificationToast = (notification: AppNotification): Toast => {
  const look = notificationLook(notification)

  return {
    id: notification.id,
    title: notification.title,
    description: describe(notification, look),
    color: look.color,
    icon: look.icon,
    closable: false,
    unread: !notification.read_at,
    clickable: true,
    date: dateFormat.format(new Date(notification.created_at)),
    author: notification.author_name ?? undefined,
    email: notification.author_email ?? undefined,
  }
}
