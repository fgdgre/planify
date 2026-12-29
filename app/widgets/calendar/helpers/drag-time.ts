const DAY_MINUTES = 1440
const STEP = 15

export const minutesAt = (y: number, { top, height }: { top: number; height: number }) => {
  const minutes = Math.round((((y - top) / height) * DAY_MINUTES) / STEP) * STEP
  return Math.min(DAY_MINUTES, Math.max(0, minutes))
}

export const draggedPeriod = (day: string, from: number, to: number) => {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const first = Math.min(from, to, DAY_MINUTES - STEP)
  const last = Math.max(from, to, first + STEP)

  return { start: new Date(year, month - 1, date, 0, first), end: new Date(year, month - 1, date, 0, last) }
}

export interface Period {
  start: Date
  end: Date
}

export type EventPart = 'whole' | 'start' | 'end'

const midnightOf = (day: string) => {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, date)
}

const atMinutes = (day: Date, minutes: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes)

const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))

export const changedPeriod = ({ start, end }: Period, part: EventPart, day: string, minutes: number): Period => {
  if (part === 'whole') {
    const from = atMinutes(midnightOf(day), between(minutes, 0, DAY_MINUTES - STEP))
    return { start: from, end: new Date(from.getTime() + end.getTime() - start.getTime()) }
  }

  const minutesOf = (date: Date) => date.getHours() * 60 + date.getMinutes()
  if (part === 'end') return { start, end: atMinutes(start, between(minutes, minutesOf(start) + STEP, DAY_MINUTES)) }

  const latest = end.toDateString() === start.toDateString() ? minutesOf(end) - STEP : DAY_MINUTES - STEP
  return { start: atMinutes(start, between(minutes, 0, latest)), end }
}
