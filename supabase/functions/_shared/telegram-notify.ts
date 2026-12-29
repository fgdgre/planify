import { priorityLine } from './priority.ts'
import type { SendResult } from './telegram-api.ts'
import {
  type AccountLine,
  type MessageButton,
  type OutgoingMessage,
  accountLine,
  anchor,
  cut,
  escapeHtml,
  eventUrl,
  fitting,
  isHttpsUrl,
  joinBlocks,
  settingsButton,
  titleOf,
  withButtons,
} from './telegram-messages.ts'
import { sendOrSimplify } from './telegram-remind.ts'
import { formatDay, formatTime, localDate, resolveTimeZone } from './telegram-time.ts'

export type DueNotification = AccountLine & {
  notification_id: string
  user_id: string
  chat_id: number
  type: string
  title: string | null
  description: string | null
  author: string | null
  event_id: string | null
  start_at: string | null
  previous_start_at: string | null
  all_day: boolean
  occurrence_count: number | null
  time_zone: string | null
  priority?: string | null
  event_link?: string | null
  conflict?: string | null
}

export interface NotificationStore {
  due(): Promise<DueNotification[]>
  record(notificationIds: string[]): Promise<void>
  removeLink(userId: string): Promise<void>
}

export type NotificationRun = { due: number; sent: number; blocked: number; failed: number; unrecorded: number }

type NotificationContext = {
  store: NotificationStore
  send(chatId: number, message: OutgoingMessage): Promise<SendResult>
  appOrigin: string
  isTimeUp?: () => boolean
}

const LINE_LENGTH = 200
const LIST_LINE_LENGTH = 80
const LIST_INDENT = '      '

const LOOKS: Record<string, { icon: string; label?: string }> = {
  event_created: { icon: '📅', label: 'New event' },
  event_invited: { icon: '✉️', label: 'Invitation' },
  event_moved: { icon: '🔁', label: 'Moved' },
  event_cancelled: { icon: '❌', label: 'Cancelled' },
  event_deleted: { icon: '🗑', label: 'Deleted' },
  event_conflict: { icon: '⚡', label: 'At the same time' },
  account_connected: { icon: '🔗' },
  account_disconnected: { icon: '🔌' },
  account_reconnect: { icon: '⚠️' },
  preferences_updated: { icon: '⚙️' },
}

const lookOf = (item: DueNotification) => LOOKS[item.type] ?? { icon: '🔔' }

const dateOf = (item: DueNotification, timeZone: string) =>
  item.all_day ? item.start_at!.slice(0, 10) : localDate(new Date(item.start_at!), timeZone)

const whenOf = (item: DueNotification, timeZone: string) => {
  if (!item.start_at) return null

  const day = formatDay(dateOf(item, timeZone))
  const start = item.all_day ? day : `${day}, ${formatTime(item.start_at, timeZone)}`
  const count = item.occurrence_count ?? 0

  return count > 1 ? `${count} events from ${start}` : start
}

const previousOf = (item: DueNotification, timeZone: string) =>
  item.previous_start_at ? whenOf({ ...item, start_at: item.previous_start_at, occurrence_count: null }, timeZone) : null

const linkOf = (item: DueNotification, timeZone: string, appOrigin: string) =>
  item.event_id && item.start_at ? eventUrl(appOrigin, item.event_id, dateOf(item, timeZone)) : null

const notificationsButton = (appOrigin: string): MessageButton => ({
  text: 'Open Notifications',
  url: `${appOrigin}/app/notifications/`,
})

const fallbackButton = (item: DueNotification, appOrigin: string) =>
  item.type === 'account_reconnect' ? settingsButton(appOrigin) : notificationsButton(appOrigin)

const adviceOf = (item: DueNotification) =>
  (item.description ?? '').split('\n').map((line, index) => `${index ? '• ' : ''}${escapeHtml(cut(line, LINE_LENGTH))}`)

const conflictsOf = ({ conflict }: DueNotification) =>
  (conflict ?? '').split('\n').filter(Boolean).map((line) => `⚡ ${escapeHtml(cut(line, LINE_LENGTH))}`)

const googleButton = ({ event_link: link, account_email: email }: DueNotification): MessageButton => {
  if (!isHttpsUrl(link)) return { text: '', url: '' }

  const url = new URL(link)
  if (email) url.searchParams.set('authuser', email)
  return { text: 'Open in Google', url: url.toString() }
}

const single = (item: DueNotification, timeZone: string, appOrigin: string): OutgoingMessage => {
  const { icon, label } = lookOf(item)
  const when = whenOf(item, timeZone)
  const zone = when && !item.all_day ? ` (${timeZone})` : ''
  const shows = (detail: string) => item.message_details.includes(detail)
  const heading = [item.type === 'event_conflict' ? '' : accountLine(item), `${icon} <b>${titleOf(item.title, LINE_LENGTH)}</b>${label ? ` - ${label}` : ''}`]
  const lines = [priorityLine(item.priority), when ? `⏰ ${when}${zone}` : '']
  const previous = previousOf(item, timeZone)

  if (previous) lines.push(`↩️ Before: ${previous}`)

  if (item.type === 'event_conflict') {
    lines.push(...adviceOf(item))
  } else if (label) {
    if (shows('location') && item.description?.trim()) lines.push(`📍 ${escapeHtml(cut(item.description, LINE_LENGTH))}`)
    if (shows('organizer') && item.author?.trim()) lines.push(`👤 ${escapeHtml(cut(item.author, LINE_LENGTH))}`)
  } else if (item.description?.trim()) {
    lines.push(escapeHtml(cut(item.description, LINE_LENGTH)))
  }

  lines.push(...conflictsOf(item))

  const url = linkOf(item, timeZone, appOrigin)

  return withButtons(joinBlocks([heading, lines]), [
    url ? { text: 'Open in Planify', url } : fallbackButton(item, appOrigin),
    googleButton(item),
  ])
}

const row = (item: DueNotification, timeZone: string, appOrigin: string) => {
  const { icon, label } = lookOf(item)
  const url = linkOf(item, timeZone, appOrigin)
  const title = titleOf(item.title, LIST_LINE_LENGTH)
  const previous = previousOf(item, timeZone)
  const when = [whenOf(item, timeZone), previous && `(was ${previous})`].filter(Boolean).join(' ')
  const about = label
    ? [label, when].filter(Boolean).join(' · ')
    : escapeHtml(cut(item.description ?? '', LIST_LINE_LENGTH))

  const details = [priorityLine(item.priority), about, ...conflictsOf(item), item.type === 'event_conflict' ? '' : accountLine(item)].flatMap((line) => (line ? [`${LIST_INDENT}${line}`] : []))

  return [`${icon} ${url ? anchor(url, title) : title}`, ...details].join('\n')
}

export function buildNotificationsMessage(items: DueNotification[], appOrigin: string): OutgoingMessage {
  const timeZone = resolveTimeZone(items[0]?.time_zone)
  if (items.length === 1) return single(items[0]!, timeZone, appOrigin)

  const rows = fitting(items.map((item) => row(item, timeZone, appOrigin)))
  const leftOut = items.length - rows.length
  const showsTimes = items.some((item) => item.start_at && !item.all_day)

  if (leftOut) rows.push(`…and ${leftOut} more`)
  if (showsTimes) rows.push('', `Times are in ${timeZone}.`)

  return withButtons([`<b>${items.length} updates in Planify</b>`, '', ...rows].join('\n'), [notificationsButton(appOrigin)])
}

const groupByUser = (items: DueNotification[]) => {
  const groups = new Map<string, DueNotification[]>()
  for (const item of items) groups.set(item.user_id, [...(groups.get(item.user_id) ?? []), item])

  return [...groups.values()]
}

export async function sendDueNotifications({ store, send, appOrigin, isTimeUp }: NotificationContext): Promise<NotificationRun> {
  const due = await store.due()
  const run: NotificationRun = { due: due.length, sent: 0, blocked: 0, failed: 0, unrecorded: 0 }
  const groups = groupByUser(due)

  for (const [index, items] of groups.entries()) {
    if (isTimeUp?.()) break
    const { user_id: userId, chat_id: chatId } = items[0]!
    const result = await sendOrSimplify(send, chatId, buildNotificationsMessage(items, appOrigin))

    if (result.ok) {
      run.sent += 1
      await store.record(items.map((item) => item.notification_id)).catch(() => {
        run.unrecorded += 1
      })
      continue
    }

    if (result.reason === 'blocked') {
      run.blocked += 1
      await store.removeLink(userId).catch(() => undefined)
      continue
    }

    if (result.reason === 'rate_limited') {
      run.failed += groups.length - index
      break
    }

    run.failed += 1
  }

  return run
}
