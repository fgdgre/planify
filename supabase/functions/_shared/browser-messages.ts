import type { PushMessage } from './browser-push.ts'
import { priorityName } from './priority.ts'
import { cut, eventUrl, isHttpsUrl } from './telegram-messages.ts'
import { formatDay, formatTime, localDate, resolveTimeZone } from './telegram-time.ts'

type Shown = { title: string | null; time_zone: string | null; clock: string | null; priority?: string | null }

export type BrowserReminder = Shown & {
  event_id: string
  lead_minutes: number
  start_at: string
  meeting_url: string | null
  location: string | null
  account_name: string | null
  message_details: string[]
}

export type BrowserNews = Shown & {
  notification_id: string
  type: string
  description: string | null
  event_id: string | null
  start_at: string | null
  previous_start_at?: string | null
  all_day: boolean
  occurrence_count: number | null
  conflict?: string | null
}

const TITLE_LENGTH = 120
const LINE_LENGTH = 100
const ADVICE_LENGTH = 200
const LINK_MAX_LENGTH = 1000
const LINES_SHOWN = 3

const LABELS: Record<string, string> = {
  event_created: 'New event',
  event_invited: 'Invitation',
  event_moved: 'Moved',
  event_cancelled: 'Cancelled',
  event_deleted: 'Deleted',
  event_conflict: 'At the same time',
}

const linesOf = (...lines: (string | null | undefined | false)[]) => lines.filter(Boolean).join('\n')

const clockTime = (iso: string, { time_zone: zone, clock }: Shown) => {
  const time = formatTime(iso, resolveTimeZone(zone))
  if (clock !== '12h') return time

  const hour = Number(time.slice(0, 2))
  return `${hour % 12 || 12}${time.slice(2)} ${hour < 12 ? 'AM' : 'PM'}`
}

const nameOf = (title: string | null) => cut(title ?? '', TITLE_LENGTH) || 'Untitled event'

export function reminderMessage(event: BrowserReminder, appOrigin: string): PushMessage {
  const shows = (detail: string) => event.message_details.includes(detail)
  const { meeting_url: link } = event
  const canJoin = shows('meeting') && isHttpsUrl(link) && link.length <= LINK_MAX_LENGTH

  return {
    title: nameOf(event.title),
    body: linesOf(
      priorityName(event.priority),
      `Starts at ${clockTime(event.start_at, event)}`,
      shows('location') && cut(event.location ?? '', LINE_LENGTH),
      shows('account_name') && cut(event.account_name ?? '', LINE_LENGTH),
    ),
    url: eventUrl(appOrigin, event.event_id, localDate(new Date(event.start_at), resolveTimeZone(event.time_zone))),
    tag: `event-${event.event_id}`,
    ...(canJoin ? { joinUrl: link } : {}),
  }
}

const dateOf = (item: BrowserNews, iso: string) =>
  item.all_day ? iso.slice(0, 10) : localDate(new Date(iso), resolveTimeZone(item.time_zone))

const whenOf = (item: BrowserNews, iso: string) => {
  const day = formatDay(dateOf(item, iso))
  return item.all_day ? day : `${day}, ${clockTime(iso, item)}`
}

const timesOf = (item: BrowserNews) => {
  if (!item.start_at) return null

  const when = whenOf(item, item.start_at)
  const count = item.occurrence_count ?? 0
  return linesOf(count > 1 ? `${count} events from ${when}` : when, item.previous_start_at && `Before: ${whenOf(item, item.previous_start_at)}`)
}

const adviceOf = ({ type, description, conflict }: BrowserNews) =>
  ((type === 'event_conflict' ? description : conflict) ?? '').split('\n').slice(0, LINES_SHOWN).map((line) => cut(line, ADVICE_LENGTH))

const headline = (item: BrowserNews) => {
  const label = LABELS[item.type]
  return label ? `${label}: ${nameOf(item.title)}` : nameOf(item.title)
}

const pageOf = (item: BrowserNews, appOrigin: string) => {
  if (item.type === 'account_reconnect') return `${appOrigin}/app/settings/`
  if (item.event_id && item.start_at) return eventUrl(appOrigin, item.event_id, dateOf(item, item.start_at))
  return `${appOrigin}/app/notifications/`
}

export function newsMessage(items: BrowserNews[], appOrigin: string): PushMessage {
  const first = items[0]!
  const tag = `news-${first.notification_id}`

  if (items.length === 1) {
    return {
      title: headline(first),
      body: linesOf(priorityName(first.priority), timesOf(first) ?? cut(first.description ?? '', LINE_LENGTH), ...adviceOf(first)),
      url: pageOf(first, appOrigin),
      tag,
    }
  }

  const leftOut = items.length - LINES_SHOWN
  return {
    title: `${items.length} updates in Planify`,
    body: linesOf(...items.slice(0, LINES_SHOWN).map((item) => `${cut(headline(item), LINE_LENGTH)}${item.conflict ? ' (overlaps another event)' : ''}`), leftOut > 0 && `and ${leftOut} more`),
    url: `${appOrigin}/app/notifications/`,
    tag,
  }
}
