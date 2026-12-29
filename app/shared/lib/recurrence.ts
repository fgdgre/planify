export const REPEATING_EVENT_LABEL = 'Repeating event'

const FREQUENCIES: Record<string, { adverb: string; plural: string }> = {
  DAILY: { adverb: 'daily', plural: 'days' },
  WEEKLY: { adverb: 'weekly', plural: 'weeks' },
  MONTHLY: { adverb: 'monthly', plural: 'months' },
  YEARLY: { adverb: 'yearly', plural: 'years' },
}

export const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

export type Weekday = (typeof WEEKDAYS)[number]

export const WEEKDAY_LABELS: Record<Weekday, string> = { MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' }
const WORKDAYS = 'MO,TU,WE,TH,FR'

const parseRule = (rule: string) => {
  const parts = new Map<string, string>()

  for (const part of rule.replace(/^RRULE:/i, '').split(';')) {
    const [key, value] = part.split('=')
    if (key && value) parts.set(key.trim().toUpperCase(), value.trim().toUpperCase())
  }

  return parts
}

export function describeRecurrence(rule: string | null | undefined): string {
  if (!rule) return REPEATING_EVENT_LABEL

  const parts = parseRule(rule)
  const frequency = FREQUENCIES[parts.get('FREQ') ?? '']
  const interval = Number(parts.get('INTERVAL') ?? 1)

  if (!frequency || !Number.isInteger(interval) || interval < 1) return REPEATING_EVENT_LABEL

  const base = interval === 1 ? `Repeats ${frequency.adverb}` : `Repeats every ${interval} ${frequency.plural}`
  if (parts.get('FREQ') !== 'WEEKLY') return base

  const requested = (parts.get('BYDAY') ?? '').split(',')
  const days = WEEKDAYS.filter((day) => requested.includes(day))

  if (!days.length) return base
  if (interval === 1 && days.join(',') === WORKDAYS) return 'Repeats every weekday'

  return `${base} on ${days.map((day) => WEEKDAY_LABELS[day]).join(', ')}`
}

export const MAX_REPEAT_DATES = 200

export const REPEAT_FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const

export interface Repeat {
  frequency: (typeof REPEAT_FREQUENCIES)[number]
  interval: number
  days: Weekday[]
}

interface Period {
  start: Date
  end: Date
}

export const weekdayOf = (date: Date): Weekday => WEEKDAYS[(date.getDay() + 6) % 7]!

export const ruleOf = ({ frequency, interval, days }: Repeat): string => {
  const chosen = frequency === 'WEEKLY' ? WEEKDAYS.filter((day) => days.includes(day)) : []

  return [`RRULE:FREQ=${frequency}`, interval > 1 && `INTERVAL=${interval}`, chosen.length && `BYDAY=${chosen.join(',')}`].filter(Boolean).join(';')
}

export const repeatOf = (rule: string | null | undefined): Repeat | null => {
  const parts = parseRule(rule ?? '')
  const frequency = REPEAT_FREQUENCIES.find((known) => known === parts.get('FREQ'))
  const interval = Number(parts.get('INTERVAL') ?? 1)
  if (!frequency || !Number.isInteger(interval) || interval < 1) return null

  const requested = (parts.get('BYDAY') ?? '').split(',')
  return { frequency, interval, days: WEEKDAYS.filter((day) => requested.includes(day)) }
}

const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes())

const addMonths = (date: Date, months: number) => {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay), date.getHours(), date.getMinutes())
}

const daysBetween = (one: Date, two: Date) =>
  Math.round((Date.UTC(two.getFullYear(), two.getMonth(), two.getDate()) - Date.UTC(one.getFullYear(), one.getMonth(), one.getDate())) / 86_400_000)

export const repeatDates = ({ start, end }: Period, rule: string, until: Date): Period[] => {
  const repeat = repeatOf(rule)
  if (!repeat) return [{ start, end }]

  const lastMoment = addDays(new Date(until.getFullYear(), until.getMonth(), until.getDate()), 1)
  const length = daysBetween(start, end)
  const monday = addDays(start, -WEEKDAYS.indexOf(weekdayOf(start)))
  const days = repeat.days.length ? repeat.days : [weekdayOf(start)]
  const periods: Period[] = []

  const startsOfTurn = (turn: number) => {
    const step = turn * repeat.interval
    if (repeat.frequency === 'DAILY') return [addDays(start, step)]
    if (repeat.frequency === 'MONTHLY') return [addMonths(start, step)]
    if (repeat.frequency === 'YEARLY') return [addMonths(start, step * 12)]
    return days.map((day) => addDays(monday, step * 7 + WEEKDAYS.indexOf(day)))
  }

  for (let turn = 0; ; turn += 1) {
    for (const from of startsOfTurn(turn)) {
      if (from >= lastMoment || periods.length > MAX_REPEAT_DATES) return periods
      if (from < start) continue

      const to = addDays(from, length)
      periods.push({ start: from, end: new Date(to.getFullYear(), to.getMonth(), to.getDate(), end.getHours(), end.getMinutes()) })
    }
  }
}
