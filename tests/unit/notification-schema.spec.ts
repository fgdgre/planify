import { describe, expect, it } from 'vitest'
import { opensEvent } from '@features/notification-center/helpers/look'
import { notificationSchema } from '@features/notification-center/schemas/notification'
import type { AppNotification } from '@shared/types/notification'

const notification = (fields: Partial<AppNotification>): AppNotification => ({
  id: 'n1',
  user_id: 'u1',
  type: 'event_created',
  source: 'google',
  title: 'Client call',
  description: null,
  author_name: null,
  author_email: null,
  calendar_event_id: 'e1',
  event_start_at: null,
  read_at: null,
  created_at: '2026-12-05T10:00:00.000Z',
  recurring_event_id: null,
  recurrence_rule: null,
  occurrence_count: null,
  reminder_lead_minutes: null,
  all_day: false,
  previous_start_at: null,
  ...fields,
})

describe('opensEvent', () => {
  it('opens the event only for events that still exist', () => {
    expect(opensEvent(notification({ type: 'event_invited' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_moved' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_reminder' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_cancelled' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_created', calendar_event_id: null }))).toBe(false)
    expect(opensEvent(notification({ type: 'event_deleted' }))).toBe(false)
  })
})

describe('notificationSchema', () => {
  const row = {
    id: '11111111-1111-4111-8111-111111111111',
    user_id: '22222222-2222-4222-8222-222222222222',
    type: 'event_created',
    source: 'google',
    title: 'Client call',
    description: null,
    author_name: null,
    author_email: null,
    calendar_event_id: null,
    event_start_at: null,
    read_at: null,
    created_at: '2026-12-05T10:00:00.000Z',
  }

  it('reads a row without the repeating-event fields as a one-off event', () => {
    expect(notificationSchema.parse(row)).toMatchObject({ recurring_event_id: null, recurrence_rule: null, occurrence_count: null })
  })

  it('keeps the repeating-event fields of a row that has them', () => {
    const parsed = notificationSchema.parse({ ...row, recurring_event_id: 'series1', recurrence_rule: 'RRULE:FREQ=DAILY', occurrence_count: 3 })
    expect(parsed).toMatchObject({ recurring_event_id: 'series1', recurrence_rule: 'RRULE:FREQ=DAILY', occurrence_count: 3 })
  })

  it('reads a row without a reminder lead time as not a reminder', () => {
    expect(notificationSchema.parse(row)).toMatchObject({ reminder_lead_minutes: null })
  })

  it('keeps the lead time of a reminder row', () => {
    expect(notificationSchema.parse({ ...row, type: 'event_reminder', source: 'telegram', reminder_lead_minutes: 15 })).toMatchObject({
      reminder_lead_minutes: 15,
    })
  })
})
