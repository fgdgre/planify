export const FALLBACK_TIME_ZONE = 'UTC'
const DAY_MS = 86_400_000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

type ClockParts = { year: number; month: number; day: number; hour: number; minute: number; second: number }

export function resolveTimeZone(candidate: unknown): string {
  if (typeof candidate !== 'string' || !candidate.trim()) return FALLBACK_TIME_ZONE

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate })
    return candidate
  } catch {
    return FALLBACK_TIME_ZONE
  }
}

const clockIn = (at: Date, timeZone: string): ClockParts => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at)

  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0)

  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour') % 24,
    minute: read('minute'),
    second: read('second'),
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

const offsetAt = (at: Date, timeZone: string): number => {
  const clock = clockIn(at, timeZone)
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second)

  return asUtc - Math.floor(at.getTime() / 1000) * 1000
}

export function formatTime(iso: string, timeZone: string): string {
  const clock = clockIn(new Date(iso), timeZone)
  return `${pad(clock.hour)}:${pad(clock.minute)}`
}

export function localDate(at: Date, timeZone: string): string {
  const clock = clockIn(at, timeZone)
  return `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`
}

export function formatLocalIso(iso: string, timeZone: string): string {
  const at = new Date(iso)
  const clock = clockIn(at, timeZone)
  const offset = Math.round(offsetAt(at, timeZone) / 60_000)
  const size = Math.abs(offset)
  const time = [clock.hour, clock.minute, clock.second].map(pad).join(':')

  return `${localDate(at, timeZone)}T${time}${offset < 0 ? '-' : '+'}${pad(Math.floor(size / 60))}:${pad(size % 60)}`
}

export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function formatDay(date: string): string {
  const day = new Date(`${date}T00:00:00.000Z`)
  return `${WEEKDAYS[day.getUTCDay()]}, ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`
}

export function dayBounds(date: string, timeZone: string): { from: Date; to: Date } {
  return { from: fromWallClock(`${date}T00:00:00.000`, timeZone), to: fromWallClock(`${shiftDate(date, 1)}T00:00:00.000`, timeZone) }
}

export function fromWallClock(clock: string, timeZone: string): Date {
  const wallClock = Date.parse(`${clock}Z`)
  const firstGuess = wallClock - offsetAt(new Date(wallClock), timeZone)

  return new Date(wallClock - offsetAt(new Date(firstGuess), timeZone))
}
