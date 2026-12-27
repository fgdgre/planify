import type { AppNotification } from '@shared/types/notification'

type Look = { icon: string; opensEvent?: boolean }

const LOOKS: Record<string, Look> = {
  event_created: { icon: 'lucide:calendar-plus', opensEvent: true },
  event_invited: { icon: 'lucide:mail-plus', opensEvent: true },
  event_moved: { icon: 'lucide:calendar-clock', opensEvent: true },
  event_cancelled: { icon: 'lucide:calendar-x', opensEvent: true },
  event_deleted: { icon: 'lucide:trash-2' },
  event_reminder: { icon: 'lucide:alarm-clock', opensEvent: true },
  account_connected: { icon: 'lucide:link' },
  account_disconnected: { icon: 'lucide:unlink' },
  account_reconnect: { icon: 'lucide:unplug' },
  preferences_updated: { icon: 'lucide:settings' },
}

const FALLBACK: Look = { icon: 'lucide:bell' }

export const notificationLook = (notification: AppNotification): Look => LOOKS[notification.type] ?? FALLBACK

export const opensEvent = (notification: AppNotification) =>
  Boolean(notificationLook(notification).opensEvent && notification.calendar_event_id)
