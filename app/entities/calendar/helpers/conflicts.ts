import { pairKeyOf } from '@shared/lib/conflict-key'
import { PRIORITIES, type EventPriority } from '@shared/lib/priority'
import type { CalendarEventDisplay } from '../types'

export const matters = (one: EventPriority, two: EventPriority) => Math.sign(PRIORITIES.indexOf(two) - PRIORITIES.indexOf(one))

export const canClash = (event: Pick<CalendarEventDisplay, 'all_day' | 'cancelled' | 'declined' | 'end_at'>, now: Date) =>
  !event.all_day && !event.cancelled && !event.declined && Date.parse(event.end_at) > now.getTime()

export const conflictingIds = (events: CalendarEventDisplay[], kept: Set<string>, now: Date) => {
  const busy = events.filter((event) => canClash(event, now)).sort((one, two) => Date.parse(one.start_at) - Date.parse(two.start_at))
  const ids = new Set<string>()

  busy.forEach((event, index) => {
    for (const other of busy.slice(index + 1)) {
      if (Date.parse(other.start_at) >= Date.parse(event.end_at)) break
      if (other.meeting_key === event.meeting_key || kept.has(pairKeyOf(event.meeting_key, other.meeting_key))) continue
      ids.add(event.id).add(other.id)
    }
  })

  return ids
}

export const conflictAdvice = ({ priority, otherPriority, other }: { priority: EventPriority; otherPriority: EventPriority; other: CalendarEventDisplay }) => {
  const order = matters(priority, otherPriority)
  const answer = other.answer === 'tentative' ? `You said maybe to “${other.title}”. ` : other.answer === 'needsAction' ? `“${other.title}” still waits for your answer. ` : ''

  if (!order) return `${answer}Both have the same priority.`
  if (order > 0) return `${answer}This event has the higher priority.`
  return answer ? `${answer}It has the higher priority.` : `“${other.title}” has the higher priority.`
}

export const belongsTogether = (one: CalendarEventDisplay, two: CalendarEventDisplay, conflicts: Set<string>) => {
  if (one.meeting_key === two.meeting_key) return one.start_at === two.start_at
  return conflicts.has(one.id) && conflicts.has(two.id) && Date.parse(one.start_at) < Date.parse(two.end_at) && Date.parse(two.start_at) < Date.parse(one.end_at)
}
