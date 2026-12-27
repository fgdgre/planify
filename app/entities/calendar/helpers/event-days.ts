export interface EventPeriod {
  start_at: string
  end_at: string
  all_day: boolean
}

type SourcedPeriod = EventPeriod & ({ source: 'internal' | 'google' } | { is_internal: boolean })

const DAY_ONLY_TIME = /T(00|12):00:00\.000Z$/

const pad = (value: number) => String(value).padStart(2, '0')

const parseIso = (iso: string) => new Date(iso.replace(/\[.*\]$/, ''))

const isGoogle = (event: SourcedPeriod) => ('source' in event ? event.source === 'google' : !event.is_internal)

export const toLocalDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const dayToDate = (day: string) => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

const shiftDay = (day: string, amount: number) => {
  const date = dayToDate(day)
  date.setDate(date.getDate() + amount)
  return toLocalDay(date)
}

const storedDay = (iso: string) => {
  const date = parseIso(iso)
  const utc = date.toISOString()
  return DAY_ONLY_TIME.test(utc) ? utc.slice(0, 10) : toLocalDay(date)
}

export const firstDayOf = ({ start_at, all_day }: Pick<EventPeriod, 'start_at' | 'all_day'>) =>
  all_day ? storedDay(start_at) : toLocalDay(parseIso(start_at))

export const lastDayOf = (event: SourcedPeriod) => {
  if (!event.all_day) return toLocalDay(parseIso(event.end_at))

  const first = firstDayOf(event)
  const last = isGoogle(event) ? shiftDay(storedDay(event.end_at), -1) : storedDay(event.end_at)
  return last > first ? last : first
}

export const startOf = (event: Pick<EventPeriod, 'start_at' | 'all_day'>) =>
  event.all_day ? dayToDate(firstDayOf(event)) : parseIso(event.start_at)

export const endOf = (event: SourcedPeriod) =>
  event.all_day ? dayToDate(shiftDay(lastDayOf(event), 1)) : parseIso(event.end_at)

export const toAllDayPeriod = (firstDay: string, lastDay: string) => ({
  start_at: `${firstDay}T00:00:00.000Z`,
  end_at: `${lastDay}T12:00:00.000Z`,
})

const FETCH_MARGIN_MS = 24 * 60 * 60 * 1000

export const widenForAllDay = ({ start, end }: { start: string; end: string }) => ({
  start: new Date(Date.parse(start) - FETCH_MARGIN_MS).toISOString(),
  end: new Date(Date.parse(end) + FETCH_MARGIN_MS).toISOString(),
})

export const isInRange = (event: SourcedPeriod, { start, end }: { start: string; end: string }) => {
  const begins = startOf(event).getTime()

  return begins < Date.parse(end) && (begins >= Date.parse(start) || endOf(event).getTime() > Date.parse(start))
}

const clock = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

export const timeOnDay = (event: SourcedPeriod, day: Date) => {
  const nextDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
  const beganEarlier = startOf(event) < day

  if (event.all_day || (beganEarlier && endOf(event) >= nextDay)) return 'All day'
  return beganEarlier ? `Until ${clock(endOf(event))}` : clock(startOf(event))
}
