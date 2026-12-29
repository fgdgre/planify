import { priorityLine } from './priority.ts'
import { noteToTelegramHtml, stripTags } from './telegram-note.ts'
import { FALLBACK_TIME_ZONE, dayBounds, formatDay, formatTime, localDate, resolveTimeZone, shiftDate } from './telegram-time.ts'

export type MessageButton = { text: string; url: string }
export type OutgoingMessage = { text: string; buttons?: MessageButton[] }

export type AccountLine = {
  account_name: string | null
  account_email: string | null
  message_details: string[]
}

export type ReminderEvent = AccountLine & {
  event_id: string
  title: string | null
  start_at: string
  end_at: string
  meeting_url: string | null
  location: string | null
  time_zone: string | null
  note_title: string | null
  note_content: string | null
  organizer: string | null
  priority?: string | null
}

export type AgendaEvent = {
  id: string
  title: string | null
  start_at: string
  end_at: string
  all_day: boolean
  location: string | null
  meeting_url: string | null
  organizer: string | null
  notes: string[]
}

export type BotCommand = { name: string; argument: string }

const UNTITLED = 'Untitled event'
const ACCOUNT_LINE_LENGTH = 80
const NOTE_PREVIEW_LENGTH = 600
const REMINDER_LINE_LENGTH = 200
const AGENDA_LINE_LENGTH = 80
const AGENDA_MAX_EVENTS = 30
const AGENDA_MAX_LENGTH = 3800
const AGENDA_DETAIL_INDENT = '      '
const COMMAND_RE = /^\/([a-z_]+)(?:@\w+)?(?:\s+(.*))?$/i

export const COMMANDS: { command: string; description: string }[] = [
  { command: 'today', description: "Today's events" },
  { command: 'tomorrow', description: "Tomorrow's events" },
  { command: 'settings', description: 'Reminders, message details and time zone' },
  { command: 'help', description: 'What this bot can do' },
  { command: 'stop', description: 'Disconnect this chat from Planify' },
]

export function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false

  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function parseCommand(text: string): BotCommand | null {
  const match = COMMAND_RE.exec(text.trim())
  if (!match) return null

  return { name: match[1]!.toLowerCase(), argument: (match[2] ?? '').trim() }
}

export function minutesUntil(startAt: string, now: Date): number {
  return Math.max(0, Math.ceil((Date.parse(startAt) - now.getTime()) / 60_000))
}

export const withButtons = (text: string, buttons: MessageButton[]): OutgoingMessage => {
  const usable = buttons.filter((button) => isHttpsUrl(button.url))
  return usable.length ? { text, buttons: usable } : { text }
}

export const eventUrl = (appOrigin: string, eventId: string, date: string) => `${appOrigin}/app/calendar/?eventId=${eventId}&date=${date}`

export const anchor = (url: string, text: string) => (isHttpsUrl(url) ? `<a href="${escapeHtml(url).replaceAll('"', '&quot;')}">${text}</a>` : text)

export const settingsButton = (appOrigin: string): MessageButton => ({ text: 'Open Settings', url: `${appOrigin}/app/settings/` })

const leadLabel = (leadMinutes: number) =>
  leadMinutes === 60 ? '1 hour' : `${leadMinutes} ${leadMinutes === 1 ? 'minute' : 'minutes'}`

const DETAIL_LABELS: Record<string, string> = {
  account_name: 'account name',
  account_email: 'account email',
  location: 'location',
  meeting: 'meeting link',
  organizer: 'organizer',
  notes: 'notes',
}

const NOTIFICATION_LABELS: Record<string, string> = {
  event_created: 'new events',
  event_invited: 'invitations',
  event_moved: 'moved events',
  event_cancelled: 'cancelled events',
  event_deleted: 'deleted events',
  event_conflict: 'events at the same time',
  account_connected: 'connected accounts',
  account_disconnected: 'disconnected accounts',
  account_reconnect: 'broken connections',
  preferences_updated: 'changed settings',
}

const listed = (labels: string[]) => (labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels.join(''))

const leadsLabel = (leadMinutes: number[]) => listed(leadMinutes.map(leadLabel))

const detailsLabel = (details: string[]) => listed(details.map((detail) => DETAIL_LABELS[detail] ?? detail)) || 'title and time only'

const notificationsLabel = (types: string[]) => listed(types.map((type) => NOTIFICATION_LABELS[type] ?? type)) || 'nothing'

export const cut = (text: string, length: number) => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > length ? `${flat.slice(0, length)}…` : flat
}

export const titleOf = (title: string | null, length: number) => escapeHtml(cut(title ?? '', length) || UNTITLED)

export const accountLine = ({ account_name: name, account_email: email, message_details: details }: AccountLine) =>
  [details.includes('account_name') && name, details.includes('account_email') && email]
    .flatMap((part) => (part && part.trim() ? [escapeHtml(cut(part, ACCOUNT_LINE_LENGTH))] : []))
    .join(' - ')

export const joinBlocks = (blocks: string[][]) =>
  blocks
    .map((lines) => lines.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n')

export function buildReminderMessage(event: ReminderEvent, appOrigin: string, now: Date): OutgoingMessage {
  const timeZone = resolveTimeZone(event.time_zone)
  const minutes = minutesUntil(event.start_at, now)
  const hours = `${formatTime(event.start_at, timeZone)}–${formatTime(event.end_at, timeZone)}`

  const shows = (detail: string) => event.message_details.includes(detail)

  const heading = [
    accountLine(event),
    `<b>${titleOf(event.title, REMINDER_LINE_LENGTH)}</b> - ${minutes ? `Starts in ${minutes} min` : 'Starts now'}`,
  ]
  const about = [priorityLine(event.priority), `⏰ ${hours} (${timeZone})`]
  const notes: string[] = []

  if (shows('location') && event.location?.trim()) about.push(`📍 ${escapeHtml(cut(event.location, REMINDER_LINE_LENGTH))}`)
  if (shows('organizer') && event.organizer?.trim()) about.push(`👤 ${escapeHtml(cut(event.organizer, REMINDER_LINE_LENGTH))}`)
  if (shows('notes') && event.note_title?.trim()) notes.push(`📝 <b>${escapeHtml(cut(event.note_title, REMINDER_LINE_LENGTH))}</b>`)

  const note = shows('notes') && noteToTelegramHtml(event.note_content, NOTE_PREVIEW_LENGTH)
  if (note) notes.push(note)

  const date = localDate(new Date(event.start_at), timeZone)

  return withButtons(joinBlocks([heading, about, notes]), [
    { text: 'Join meeting', url: (shows('meeting') && event.meeting_url) || '' },
    { text: 'Open in Planify', url: eventUrl(appOrigin, event.event_id, date) },
  ])
}

const lastDayOf = ({ start_at: startAt, end_at: endAt }: AgendaEvent) => {
  const end = new Date(endAt).toISOString()
  const last = end.endsWith('T00:00:00.000Z') ? shiftDate(end.slice(0, 10), -1) : end.slice(0, 10)

  return last > startAt.slice(0, 10) ? last : startAt.slice(0, 10)
}

export function eventsOnDay<T extends AgendaEvent>(events: T[], date: string, timeZone: string): T[] {
  const { from, to } = dayBounds(date, timeZone)

  return events
    .filter((event) => {
      if (event.all_day) return event.start_at.slice(0, 10) <= date && lastDayOf(event) >= date

      const start = Date.parse(event.start_at)
      return start < to.getTime() && (start >= from.getTime() || Date.parse(event.end_at) > from.getTime())
    })
    .sort((left, right) => Number(right.all_day) - Number(left.all_day) || Date.parse(left.start_at) - Date.parse(right.start_at))
}

const hasEnded = (event: AgendaEvent, now: Date) => !event.all_day && Date.parse(event.end_at) <= now.getTime()

const agendaDetails = (event: AgendaEvent, details: string[]) => {
  const { location, organizer, meeting_url: meetingUrl } = event
  const notes = event.notes.filter((title) => title.trim()).join(', ')
  const lines: Record<string, string | false> = {
    location: Boolean(location?.trim()) && `📍 ${escapeHtml(cut(location!, AGENDA_LINE_LENGTH))}`,
    organizer: Boolean(organizer?.trim()) && `👤 ${escapeHtml(cut(organizer!, AGENDA_LINE_LENGTH))}`,
    meeting: isHttpsUrl(meetingUrl) && `🎥 ${anchor(meetingUrl, 'Join meeting')}`,
    notes: Boolean(notes) && `📝 ${escapeHtml(cut(notes, AGENDA_LINE_LENGTH))}`,
  }

  return Object.entries(lines).flatMap(([detail, line]) => (line && details.includes(detail) ? [`${AGENDA_DETAIL_INDENT}${line}`] : []))
}

const visibleLength = (html: string) => stripTags(html).length

export const fitting = (rows: string[]) => {
  let length = 0
  const firstOverflow = rows.findIndex((row) => (length += visibleLength(row) + 1) > AGENDA_MAX_LENGTH)

  return rows.slice(0, Math.min(firstOverflow === -1 ? rows.length : firstOverflow, AGENDA_MAX_EVENTS))
}

const hoursOnDay = (event: AgendaEvent, date: string, timeZone: string) => {
  if (event.all_day) return 'All day'

  const { from, to } = dayBounds(date, timeZone)
  const beganEarlier = Date.parse(event.start_at) < from.getTime()

  if (beganEarlier && Date.parse(event.end_at) >= to.getTime()) return 'All day'
  if (beganEarlier) return `Until ${formatTime(event.end_at, timeZone)}`

  return `${formatTime(event.start_at, timeZone)}–${formatTime(event.end_at, timeZone)}`
}

export function buildAgendaMessage(
  dayName: 'Today' | 'Tomorrow',
  date: string,
  events: AgendaEvent[],
  timeZone: string,
  appOrigin: string,
  now: Date,
  details: string[],
): OutgoingMessage {
  const heading = `<b>${dayName}, ${formatDay(date)}</b>`
  const dayEvents = eventsOnDay(events, date, timeZone)

  if (!dayEvents.length) return { text: `${heading}\n\nNothing planned.` }

  const allRows = dayEvents.map((event) => {
    const row = `${hoursOnDay(event, date, timeZone)} — ${anchor(eventUrl(appOrigin, event.id, date), titleOf(event.title, AGENDA_LINE_LENGTH))}`

    return hasEnded(event, now) ? `<s>${row}</s>` : [row, ...agendaDetails(event, details)].join('\n')
  })
  const rows = fitting(allRows)
  const leftOut = allRows.length - rows.length

  if (leftOut) rows.push(`…and ${leftOut} more`)
  if (timeZone === FALLBACK_TIME_ZONE) rows.push('', `Times are in ${timeZone}.`)

  return withButtons([heading, '', ...rows].join('\n'), [
    { text: 'Open calendar', url: `${appOrigin}/app/calendar/?date=${date}` },
  ])
}

export function helpMessage(): OutgoingMessage {
  return {
    text: [
      'I remind you before each event in your Planify calendar and tell you when something changes.',
      '',
      ...COMMANDS.map((item) => `/${item.command} — ${item.description}`),
    ].join('\n'),
  }
}

export function connectedMessage(leadMinutes: number[]): OutgoingMessage {
  return {
    text: [
      '✅ This chat is now connected to your Planify account.',
      '',
      `I will remind you ${leadsLabel(leadMinutes)} before each event. You can change that in Planify → Settings.`,
      '',
      '/today — today\'s events',
      '/help — everything I can do',
    ].join('\n'),
  }
}

export function expiredLinkMessage(appOrigin: string): OutgoingMessage {
  return withButtons(
    'This link has expired or was already used. Open Settings in Planify and press Connect Telegram again.',
    [settingsButton(appOrigin)],
  )
}

export function notConnectedMessage(appOrigin: string): OutgoingMessage {
  return withButtons(
    'This chat is not connected to a Planify account yet. Open Settings in Planify and press Connect Telegram.',
    [settingsButton(appOrigin)],
  )
}

export function stoppedMessage(): OutgoingMessage {
  return { text: 'Disconnected. I will not send messages here any more. To connect again, use Settings in Planify.' }
}

export type ChatSettings = {
  leadMinutes: number[]
  messageDetails: string[]
  notificationTypes: string[]
  timeZone: string | null
}

export function settingsMessage(settings: ChatSettings, appOrigin: string): OutgoingMessage {
  const zone = settings.timeZone ? resolveTimeZone(settings.timeZone) : 'UTC. Open Planify once and I will use yours.'

  return withButtons(
    [
      `Reminders: ${leadsLabel(settings.leadMinutes)} before an event`,
      `Messages show: ${detailsLabel(settings.messageDetails)}`,
      `News about: ${notificationsLabel(settings.notificationTypes)}`,
      `Time zone: ${zone}`,
      '',
      'Change these in Planify → Settings.',
    ].join('\n'),
    [settingsButton(appOrigin)],
  )
}

export function unknownTextMessage(): OutgoingMessage {
  return { text: `I only understand commands for now.\n\n${helpMessage().text}` }
}

export function failureMessage(): OutgoingMessage {
  return { text: 'Something went wrong on our side. Please try again in a minute.' }
}
