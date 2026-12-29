import { timesOf, timeOf } from '@shared/lib/clock'

export const dateToTimeStr = (date: Date): string => {
  const h = date.getHours().toString().padStart(2, '0')
  const m = date.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

export const applyTime = (date: Date, timeStr: string): Date => {
  const [hours = 0, minutes = 0] = timeStr.split(':').map(Number)
  const next = new Date(date.getTime())
  next.setHours(hours, minutes, 0, 0)
  return next
}

export const dayLabel = (date: Date) =>
  date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).replace(',', '')

export const whenLabel = ({ date: { start, end }, all_day: allDay, startTime, endTime }: { date: { start?: Date; end?: Date }; all_day: boolean; startTime: string; endTime: string }) => {
  if (!start || !end) return 'Choose a date'

  const isOneDay = start.toDateString() === end.toDateString()
  if (allDay) return isOneDay ? `${dayLabel(start)}, all day` : `${dayLabel(start)} – ${dayLabel(end)}, all day`
  if (!startTime || !endTime) return `${dayLabel(start)}, choose a time`

  const [from, to] = [applyTime(start, startTime), applyTime(end, endTime)]
  return isOneDay ? `${dayLabel(from)}, ${timesOf(from, to)}` : `${dayLabel(from)}, ${timeOf(from)} – ${dayLabel(to)}, ${timeOf(to)}`
}

type Days = { start: Date | undefined; end: Date | undefined }

const shifted = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

const daysBetween = (one: Date, two: Date) =>
  Math.round((Date.UTC(two.getFullYear(), two.getMonth(), two.getDate()) - Date.UTC(one.getFullYear(), one.getMonth(), one.getDate())) / 86_400_000)

export const withDay = ({ start, end }: Days, edge: 'start' | 'end', day: Date): Days => {
  if (edge === 'start') return { start: day, end: shifted(day, start && end ? Math.max(0, daysBetween(start, end)) : 0) }
  return { start: start && start <= day ? start : day, end: day }
}

export const withEndTime = ({ start, end }: Days, startTime: string, endTime: string): Days => {
  if (!start || !end || !startTime || !endTime) return { start, end }

  const span = daysBetween(start, end)
  if (span === 0 && endTime <= startTime) return { start, end: shifted(start, 1) }
  if (span === 1 && endTime > startTime) return { start, end: shifted(start, 0) }
  return { start, end }
}

export const nextHalfHour = (now: Date) => {
  const half = (halves: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, halves * 30)
  const current = Math.floor((now.getHours() * 60 + now.getMinutes()) / 30)
  const next = half(current + 1)
  return next.getDate() === now.getDate() ? next : half(current)
}
