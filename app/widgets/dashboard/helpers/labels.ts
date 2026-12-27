import { countdown, timeOf, timesOf } from '@shared/lib/clock'
import type { Note } from '@shared/types/note'

export { countdown, timeOf, timesOf }

const NOTE_LENGTH = 120

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' })
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

export const dayTitle = (date: Date) => `${weekday.format(date)}, ${longDate.format(date)}`

export const dayName = (date: Date, now: Date) => {
  if (date.toDateString() === now.toDateString()) return 'Today'
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

  return date.toDateString() === tomorrow.toDateString() ? 'Tomorrow' : weekday.format(date)
}

export const nextLabel = (start: Date, end: Date, now: Date) => {
  const time = timesOf(start, end)
  if (start <= now) return { lead: 'Now, until', value: timeOf(end), time }

  const day = dayName(start, now)
  return day === 'Today' ? { lead: 'Next, in', value: countdown(start, now), time } : { lead: 'Next', value: day, time }
}

export const daySummary = ({ events, wholeDay, left, freeFrom }: { events: unknown[]; wholeDay: unknown[]; left: number; freeFrom: Date | null }) => {
  if (left) return `${left} ${left === 1 ? 'event' : 'events'} left${freeFrom ? `, free from ${timeOf(freeFrom)}` : ''}`
  if (events.length) return 'Done for today'

  return wholeDay.length ? 'No appointments today' : 'Nothing planned for today'
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' }

export const noteLine = ({ title, content_text }: Pick<Note, 'title' | 'content_text'>) => {
  const text = (content_text ?? '').replace(/&(amp|lt|gt|quot|nbsp);/g, (_, name: string) => ENTITIES[name]!).replace(/\s+/g, ' ').trim()
  const line = [title.trim(), text].filter(Boolean).join(': ')

  return line.length > NOTE_LENGTH ? `${line.slice(0, NOTE_LENGTH)}…` : line
}
