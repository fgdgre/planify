import { describe, expect, it } from 'vitest'
import { opensEvent, toNotificationToast } from '@features/notification-center/helpers/to-toast'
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
  ...fields,
})

describe('toNotificationToast', () => {
  it.each([
    ['event_created', 'success'],
    ['event_invited', 'success'],
    ['event_cancelled', 'error'],
    ['event_deleted', 'error'],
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
})
