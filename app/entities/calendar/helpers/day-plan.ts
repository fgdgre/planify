import type { CalendarEvent } from '@shared/types/calendar-event'
import { conflictKeyOf, pairKeyOf } from '@shared/lib/conflict-key'
import { endOf, isInRange, startOf } from './event-days'
import { sourceIdOf } from './filters'

const MINUTE = 60_000
const SHORTEST_FREE_TIME = 60 * MINUTE
const SHORTEST_FREE_NOW = 30 * MINUTE
const MORNING_HOUR = 6
const NEXT_TAKES_OVER = 10 * MINUTE

export interface PlannedEvent {
  event: CalendarEvent
  eventIds: string[]
  accountIds: string[]
  isOver: boolean
  isDeclined: boolean
  needsAnswer: boolean
  overlaps: { title: string; minutes: number } | null
}

export interface FreeTime {
  from: Date
  to: Date
  before: string
  isNow: boolean
}

export interface DayPlan {
  wholeDay: PlannedEvent[]
  events: PlannedEvent[]
  free: FreeTime[]
  nowBefore: string | null
  left: number
  freeFrom: Date | null
}

export interface WeekDay {
  date: Date
  isToday: boolean
  events: PlannedEvent[]
}

const startOfDay = (date: Date, shift = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + shift)

const rangeOf = (from: Date, to: Date) => ({ start: from.toISOString(), end: to.toISOString() })

const startMs = ({ event }: PlannedEvent) => startOf(event).getTime()
const endMs = ({ event }: PlannedEvent) => endOf(event).getTime()

const meetingKey = (event: CalendarEvent) => (event.ical_uid ? `${event.ical_uid} ${event.start_at}` : event.id)

const plan = (events: CalendarEvent[], now: Date): PlannedEvent[] => {
  const meetings = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    if (event.status === 'cancelled') continue
    const key = meetingKey(event)
    meetings.set(key, [...(meetings.get(key) ?? []), event])
  }

  return [...meetings.values()]
    .map((copies) => {
      const sorted = [...copies].sort((one, two) => Number(one.response_status === 'declined') - Number(two.response_status === 'declined'))
      const event = sorted[0]!
      const isOver = endOf(event) <= now
      const isDeclined = event.response_status === 'declined'

      return {
        event,
        eventIds: sorted.map(({ id }) => id),
        accountIds: [...new Set(sorted.map(sourceIdOf))],
        isOver,
        isDeclined,
        needsAnswer: !isOver && event.response_status === 'needsAction',
        overlaps: null,
      }
    })
    .sort((one, two) => startMs(one) - startMs(two) || endMs(one) - endMs(two))
}

const isBusy = ({ event, isDeclined }: PlannedEvent) => !event.all_day && !isDeclined

const isKept = (one: PlannedEvent, two: PlannedEvent, kept: Set<string>) => kept.has(pairKeyOf(conflictKeyOf(one.event), conflictKeyOf(two.event)))

const overlapOf = (planned: PlannedEvent, earlier: PlannedEvent[], now: Date, kept: Set<string>) => {
  if (!isBusy(planned)) return null

  return earlier.filter((other) => isBusy(other) && !isKept(planned, other, kept)).reduce<PlannedEvent['overlaps']>((longest, other) => {
    const until = Math.min(endMs(planned), endMs(other))
    const minutes = Math.round((until - startMs(planned)) / MINUTE)
    if (minutes <= (longest?.minutes ?? 0) || until <= now.getTime()) return longest

    return { title: other.event.title?.trim() || '(No title)', minutes }
  }, null)
}

const freeTimeIn = (busy: PlannedEvent[], now: Date): FreeTime[] => {
  const free: FreeTime[] = []
  let busyUntil = 0

  for (const planned of busy) {
    const start = startMs(planned)
    const isNow = busyUntil <= now.getTime()
    const from = isNow ? now.getTime() : busyUntil
    const isWorthNaming = isNow ? now.getHours() >= MORNING_HOUR && start - from >= SHORTEST_FREE_NOW : start - from >= SHORTEST_FREE_TIME
    if (isWorthNaming) free.push({ from: new Date(from), to: new Date(start), before: planned.event.id, isNow })
    busyUntil = Math.max(busyUntil, endMs(planned))
  }

  return free
}

export const planDay = (all: CalendarEvent[], now: Date, kept = new Set<string>()): DayPlan => {
  const tomorrow = startOfDay(now, 1)
  const today = plan(all.filter((event) => isInRange(event, rangeOf(startOfDay(now), tomorrow))), now)
  const timed = today.filter(({ event }) => !event.all_day)
  const events = timed.map((planned, index) => ({ ...planned, overlaps: overlapOf(planned, timed.slice(0, index), now, kept) }))
  const busy = events.filter(isBusy)
  const ahead = busy.filter(({ isOver }) => !isOver)
  const lastEnd = Math.max(0, ...ahead.map(endMs))

  return {
    wholeDay: today.filter(({ event }) => event.all_day),
    events,
    free: freeTimeIn(busy, now),
    nowBefore: events.find((planned) => startMs(planned) > now.getTime())?.event.id ?? null,
    left: ahead.length,
    freeFrom: lastEnd && lastEnd < tomorrow.getTime() ? new Date(lastEnd) : null,
  }
}

export const upNext = (all: CalendarEvent[], now: Date): PlannedEvent | null => {
  const ahead = plan(all, now).filter((planned) => isBusy(planned) && !planned.isOver)
  const running = ahead.filter((planned) => startMs(planned) <= now.getTime()).at(-1)
  const following = ahead.find((planned) => startMs(planned) > now.getTime())
  const isClose = following && startMs(following) - now.getTime() <= NEXT_TAKES_OVER

  return (isClose ? following : running ?? following) ?? null
}

export const weekOf = (all: CalendarEvent[], now: Date): WeekDay[] => {
  const monday = startOfDay(now, -((now.getDay() + 6) % 7))

  return Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(monday, index)
    const events = plan(all.filter((event) => isInRange(event, rangeOf(date, startOfDay(date, 1)))), now)

    return { date, isToday: date.getTime() === startOfDay(now).getTime(), events: events.filter(({ isDeclined }) => !isDeclined) }
  })
}
