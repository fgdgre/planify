import type { AppNotification } from '@shared/types/notification'

type Look = { icon: string; label: string; tint: string; opensEvent?: boolean }

const TINTS = {
  violet: 'bg-primary-soft text-primary-deep',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-warning-deep',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-sky-50 text-sky-800',
  gray: 'bg-zinc-100 text-zinc-600',
}

const LOOKS: Record<string, Look> = {
  event_created: { icon: 'lucide:calendar-plus', label: 'New event', tint: TINTS.green, opensEvent: true },
  event_invited: { icon: 'lucide:mail-plus', label: 'Invitation', tint: TINTS.violet, opensEvent: true },
  event_moved: { icon: 'lucide:calendar-clock', label: 'Moved', tint: TINTS.amber, opensEvent: true },
  event_cancelled: { icon: 'lucide:calendar-x', label: 'Cancelled', tint: TINTS.red, opensEvent: true },
  event_deleted: { icon: 'lucide:trash-2', label: 'Deleted', tint: TINTS.red },
  event_conflict: { icon: 'lucide:triangle-alert', label: 'Same time', tint: TINTS.amber, opensEvent: true },
  event_reminder: { icon: 'lucide:alarm-clock', label: 'Reminder', tint: TINTS.blue, opensEvent: true },
  account_connected: { icon: 'lucide:link', label: 'Account connected', tint: TINTS.blue },
  account_disconnected: { icon: 'lucide:unlink', label: 'Account removed', tint: TINTS.gray },
  account_reconnect: { icon: 'lucide:unplug', label: 'Broken connection', tint: TINTS.red },
  preferences_updated: { icon: 'lucide:settings', label: 'Settings', tint: TINTS.gray },
}

const FALLBACK: Look = { icon: 'lucide:bell', label: 'News', tint: TINTS.gray }

export const notificationLook = ({ type }: Pick<AppNotification, 'type'>): Look => LOOKS[type] ?? FALLBACK

export const opensEvent = (notification: AppNotification) =>
  Boolean(notificationLook(notification).opensEvent && notification.calendar_event_id)
