import type { AppNotification } from '@shared/types/notification'
import { notificationLook } from './to-toast'

export interface Change {
  id: string
  icon: string
  tone: 'info' | 'gone' | 'new'
  title: string
  isGone: boolean
  action: string
  before: string | null
  when: string
  ago: string
  isUnread: boolean
}

const ACTIONS: Record<string, string> = {
  event_created: 'added',
  event_invited: 'new invitation',
  event_moved: 'moved',
  event_cancelled: 'cancelled',
  event_deleted: 'deleted',
}
const GONE = ['event_cancelled', 'event_deleted']
const NEW = ['event_created', 'event_invited']

const MINUTE = 60_000
const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
const localDay = new Intl.DateTimeFormat('en-GB', DAY)
const storedDay = new Intl.DateTimeFormat('en-GB', { ...DAY, timeZone: 'UTC' })
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const dayOf = (iso: string, allDay: boolean) => (allDay ? storedDay : localDay).format(new Date(iso)).replace(',', '')

const momentOf = (iso: string, allDay: boolean) => (allDay ? dayOf(iso, true) : `${dayOf(iso, false)}, ${clock.format(new Date(iso))}`)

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
  const { type, event_start_at: start, previous_start_at: previous, all_day: allDay, occurrence_count: count } = notification
  const isSameDay = Boolean(start && previous && !allDay && dayOf(start, false) === dayOf(previous, false))
  const dates = GONE.includes(type) && (count ?? 0) > 1 ? `, ${count} dates` : ''

  return {
    id: notification.id,
    icon: notificationLook(notification).icon,
    tone: GONE.includes(type) ? 'gone' : NEW.includes(type) ? 'new' : 'info',
    title: notification.title,
    isGone: GONE.includes(type),
    action: ACTIONS[type] ? `${ACTIONS[type]}${dates}` : '',
    before: previous ? momentOf(previous, allDay) : null,
    when: start ? (isSameDay ? clock.format(new Date(start)) : momentOf(start, allDay)) : notification.description ?? '',
    ago: agoOf(notification.created_at, now),
    isUnread: !notification.read_at,
  }
}
