import { nextQuarter } from '@shared/lib/clock'
import type { CalendarEventDisplay } from '../types'

const LAST_HOUR = 22

export const nextFreeTime = (busy: Pick<CalendarEventDisplay, 'start_at' | 'end_at'>[], start: Date, end: Date) => {
  const length = end.getTime() - start.getTime()
  const latest = new Date(start.getFullYear(), start.getMonth(), start.getDate(), LAST_HOUR).getTime()
  let from = start.getTime()

  for (const event of [...busy].sort((one, two) => Date.parse(one.start_at) - Date.parse(two.start_at))) {
    if (from + length <= Date.parse(event.start_at)) break
    from = Math.max(from, nextQuarter(Date.parse(event.end_at)))
  }

  return length > 0 && from + length <= latest ? { start: new Date(from), end: new Date(from + length) } : null
}
