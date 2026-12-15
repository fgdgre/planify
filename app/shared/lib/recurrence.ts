export const REPEATING_EVENT_LABEL = 'Repeating event'

const FREQUENCIES: Record<string, { adverb: string; plural: string }> = {
  DAILY: { adverb: 'daily', plural: 'days' },
  WEEKLY: { adverb: 'weekly', plural: 'weeks' },
  MONTHLY: { adverb: 'monthly', plural: 'months' },
  YEARLY: { adverb: 'yearly', plural: 'years' },
}

const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const WEEKDAY_LABELS: Record<string, string> = { MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' }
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
