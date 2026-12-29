import { describe, expect, it } from 'vitest'
import { toChange } from '@features/notification-center/helpers/to-change'
import type { AppNotification } from '@shared/types/notification'

const NOW = new Date(2026, 11, 22, 10, 35)
const local = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString()

const notification = (over: Partial<AppNotification>): AppNotification => ({
  id: 'n1', user_id: 'u1', type: 'event_created', source: 'google', title: 'Sprint planning', description: null, author_name: null, author_email: null,
  calendar_event_id: 'e1', event_start_at: local(24, 11), read_at: null, created_at: new Date(2026, 11, 22, 8, 30).toISOString(), recurring_event_id: null,
  recurrence_rule: null, occurrence_count: null, reminder_lead_minutes: null, all_day: false, previous_start_at: null, priority: null, ...over,
})

describe('toChange', () => {
  it('shows a moved meeting with its old and new time', () => {
    expect(toChange(notification({ type: 'event_moved', previous_start_at: local(24, 10) }), NOW)).toMatchObject({
      title: 'Sprint planning', isGone: false, action: 'moved', before: 'Thu 24 Dec, 10:00', when: '11:00', ago: '2h ago', label: 'Moved', isUnread: true,
    })
    expect(toChange(notification({ type: 'event_moved', previous_start_at: local(23, 11) }), NOW)).toMatchObject({ before: 'Wed 23 Dec, 11:00', when: 'Thu 24 Dec, 11:00' })
  })

  it('crosses out what is gone, in a calm way', () => {
    expect(toChange(notification({ type: 'event_cancelled' }), NOW)).toMatchObject({ isGone: true, action: 'cancelled', when: 'Thu 24 Dec, 11:00', label: 'Cancelled' })
    expect(toChange(notification({ type: 'event_cancelled', recurring_event_id: 's', occurrence_count: 4 }), NOW).dates).toBe('4 dates')
  })

  it('keeps an all-day date free of times', () => {
    expect(toChange(notification({ type: 'event_invited', all_day: true, event_start_at: '2026-12-25T00:00:00Z' }), NOW)).toMatchObject({ action: 'new invitation', when: 'Fri 25 Dec' })
  })

  it('says who did it and how it repeats', () => {
    const daily = { recurring_event_id: 's', recurrence_rule: 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', occurrence_count: 12 }
    expect(toChange(notification({ ...daily, author_name: 'Priya' }), NOW)).toMatchObject({ author: 'Priya', repeats: 'Repeats weekly on Mon, Wed', dates: '12 dates' })
    expect(toChange(notification({}), NOW)).toMatchObject({ author: null, repeats: null, dates: null, action: 'added' })
  })

  it('works for news without an event', () => {
    expect(toChange(notification({ type: 'account_connected', title: 'Google account connected', description: 'a@b.c', event_start_at: null, read_at: local(22, 9) }), NOW)).toMatchObject({
      title: 'Google account connected', action: '', when: 'a@b.c', isUnread: false,
    })
  })

  it.each([
    [0, 'just now'], [5, '5 min ago'], [60 * 26, 'yesterday'], [60 * 24 * 4, '4 days ago'],
  ])('says how long ago %i minutes are', (minutes, words) => {
    expect(toChange(notification({ created_at: new Date(NOW.getTime() - minutes * 60_000).toISOString() }), NOW).ago).toBe(words)
  })

  it('names only a priority that stands out', () => {
    expect(['high', 'low', 'normal', null].map((priority) => toChange(notification({ priority }), NOW).priority)).toEqual(['High priority', 'Low priority', null, null])
  })

  it('shows the advice about two events at the same time in one sentence', () => {
    expect(toChange(notification({ type: 'event_conflict', description: 'Keep one.\nCall: high priority' }), NOW)).toMatchObject({ label: 'Same time', action: 'at the same time', advice: 'Keep one.' })
    expect(toChange(notification({ type: 'event_invited', description: 'Room 4' }), NOW).advice).toBeNull()
    expect(toChange(notification({ type: 'event_moved', conflict: 'Overlaps "Call".' }), NOW)).toMatchObject({ advice: 'Overlaps "Call".', isPair: false })
  })
})
