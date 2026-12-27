import { describe, expect, it } from 'vitest'
import { opensEvent, toNotificationToast } from '@features/notification-center/helpers/to-toast'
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

describe('toNotificationToast', () => {
  it.each([
    ['event_created', 'success'],
    ['event_invited', 'success'],
    ['event_cancelled', 'error'],
    ['event_deleted', 'error'],
    ['event_moved', 'primary'],
    ['account_reconnect', 'error'],
    ['account_connected', 'info'],
    ['account_disconnected', 'info'],
    ['preferences_updated', 'info'],
    ['something_new', 'info'],
  ])('colours %s as %s', (type, color) => {
    expect(toNotificationToast(notification({ type })).color).toBe(color)
  })

  it('marks unread and read notifications', () => {
    expect(toNotificationToast(notification({ read_at: null })).unread).toBe(true)
    expect(toNotificationToast(notification({ read_at: '2026-12-05T11:00:00.000Z' })).unread).toBe(false)
  })

  it('opens the event only for added events that still exist', () => {
    expect(opensEvent(notification({ type: 'event_invited' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_created', calendar_event_id: null }))).toBe(false)
    expect(opensEvent(notification({ type: 'event_cancelled' }))).toBe(true)
    expect(opensEvent(notification({ type: 'event_deleted' }))).toBe(false)
  })

  it('shows a reminder as its own kind that opens the event', () => {
    const reminder = notification({ type: 'event_reminder', source: 'telegram', description: 'Sent to Telegram', event_start_at: '2026-12-18T12:00:00.000Z' })
    const toast = toNotificationToast(reminder)

    expect(toast.icon).toBe('lucide:alarm-clock')
    expect(toast.description).toMatch(/^Reminder · Starts .+ · Sent to Telegram$/)
    expect(opensEvent(reminder)).toBe(true)
  })

  it('shows only the day of an all-day event, whatever the time zone', () => {
    const toast = toNotificationToast(notification({ type: 'event_invited', all_day: true, event_start_at: '2026-12-25T00:00:00+00:00' }))

    expect(toast.description).toContain('25')
    expect(toast.description).not.toMatch(/\d:\d\d/)
  })

  it('shows the new and the old time of a moved meeting', () => {
    const { description } = toNotificationToast(
      notification({ type: 'event_moved', event_start_at: '2026-12-23T09:00:00.000Z', previous_start_at: '2026-12-22T14:00:00.000Z' }),
    )

    expect(description).toMatch(/^Moved · Now .*23.* · Before .*22/)
    expect(opensEvent(notification({ type: 'event_moved' }))).toBe(true)
  })

  it('says how a new repeating event repeats', () => {
    const toast = toNotificationToast(
      notification({ recurring_event_id: 'series1', recurrence_rule: 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', event_start_at: '2026-12-07T09:00:00.000Z' }),
    )
    expect(toast.description).toMatch(/^New event · Repeats weekly on Mon, Wed · Starts /)
  })

  it('still marks a repeating event when its rule is unknown', () => {
    expect(toNotificationToast(notification({ type: 'event_invited', recurring_event_id: 'series1' })).description).toBe(
      'Invitation · Repeating event',
    )
  })

  it('does not mention repetition for a one-off event', () => {
    expect(toNotificationToast(notification({})).description).toBe('New event')
  })

  it('counts the occurrences a cancellation covers', () => {
    const series = notification({
      type: 'event_cancelled',
      recurring_event_id: 'series1',
      recurrence_rule: 'RRULE:FREQ=DAILY',
      occurrence_count: 12,
      event_start_at: '2026-12-07T09:00:00.000Z',
    })
    expect(toNotificationToast(series).description).toMatch(/^Cancelled · 12 occurrences · Repeats daily · From /)

    const single = notification({ type: 'event_cancelled', recurring_event_id: 'series1', recurrence_rule: 'RRULE:FREQ=DAILY', occurrence_count: 1 })
    expect(toNotificationToast(single).description).toBe('Cancelled · One occurrence · Repeats daily')

    expect(toNotificationToast(notification({ type: 'event_cancelled' })).description).toBe('Cancelled')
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
