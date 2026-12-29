import { timeOf } from '@shared/lib/clock'
import type { AppNotification } from '@shared/types/notification'
import { DEFAULT_PRIORITY, isPriority, priorityLabel } from '@shared/lib/priority'
import { describeRecurrence } from '@shared/lib/recurrence'
import { notificationLook } from './look'

export interface Change {
  id: string
  icon: string
  tone: 'info' | 'gone' | 'new'
  label: string
  tint: string
  title: string
  isGone: boolean
  action: string
  before: string | null
  when: string
  ago: string
  isUnread: boolean
  author: string | null
  repeats: string | null
  dates: string | null
  priority: string | null
  advice: string | null
  isPair: boolean
}

const ACTIONS: Record<string, string> = {
  event_created: 'added',
  event_invited: 'new invitation',
  event_moved: 'moved',
  event_cancelled: 'cancelled',
  event_deleted: 'deleted',
  event_conflict: 'at the same time',
  event_reminder: 'reminder',
}
const GONE = ['event_cancelled', 'event_deleted']
const NEW = ['event_created', 'event_invited']

const MINUTE = 60_000
const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
const localDay = new Intl.DateTimeFormat('en-GB', DAY)
const storedDay = new Intl.DateTimeFormat('en-GB', { ...DAY, timeZone: 'UTC' })

const dayOf = (iso: string, allDay: boolean) => (allDay ? storedDay : localDay).format(new Date(iso)).replace(',', '')

const momentOf = (iso: string, allDay: boolean) => (allDay ? dayOf(iso, true) : `${dayOf(iso, false)}, ${timeOf(new Date(iso))}`)

const agoOf = (iso: string, now: Date) => {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / MINUTE)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`

  const created = new Date(iso)
  const days = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(created.getFullYear(), created.getMonth(), created.getDate())) / (24 * 60 * MINUTE))
  if (!days) return `${Math.floor(minutes / 60)}h ago`

  return days === 1 ? 'yesterday' : `${days} days ago`
}

export const toChange = (notification: AppNotification, now: Date): Change => {
  const { type, event_start_at: start, previous_start_at: previous, all_day: allDay, occurrence_count: count, priority: shown } = notification
  const isSameDay = Boolean(start && previous && !allDay && dayOf(start, false) === dayOf(previous, false))
  const { icon, label, tint } = notificationLook(notification)
  const dates = (count ?? 0) > 1 ? `${count} dates` : null

  return {
    id: notification.id,
    icon,
    label,
    tint,
    tone: GONE.includes(type) ? 'gone' : NEW.includes(type) ? 'new' : 'info',
    title: notification.title,
    isGone: GONE.includes(type),
    action: ACTIONS[type] ? [ACTIONS[type], dates].filter(Boolean).join(', ') : '',
    before: previous ? momentOf(previous, allDay) : null,
    when: start ? (isSameDay ? timeOf(new Date(start)) : momentOf(start, allDay)) : notification.description ?? '',
    ago: agoOf(notification.created_at, now),
    isUnread: !notification.read_at,
    author: notification.author_name,
    repeats: notification.recurring_event_id ? describeRecurrence(notification.recurrence_rule) : null,
    dates,
    isPair: type === 'event_conflict',
    advice: type === 'event_conflict' ? notification.description?.split('\n')[0] ?? null : notification.conflict ?? null,
    priority: isPriority(shown) && shown !== DEFAULT_PRIORITY ? priorityLabel(shown) : null,
  }
}
