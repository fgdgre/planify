import { describe, expect, it } from 'vitest'
import 'temporal-polyfill/global'
import { mapCalendarEventRowToDisplay, mapToScheduleXEvent } from '@entities/calendar/helpers'

const row = (status: string) => ({
  id: 'e1', user_id: 'u1', google_account_id: 'a1', is_internal: false, calendar_id: 'primary', external_event_id: 'g1',
  title: 'Yoga class', description: null, location: null, start_at: '2026-12-02T18:00:00.000Z', end_at: '2026-12-02T19:00:00.000Z',
  all_day: false, status, response_status: null as string | null, recurring_event_id: null, creator_email: null, organizer_email: null, organizer_name: null, html_link: null, meeting_url: null, etag: null,
  updated_at_google: null, synced_at: '2026-12-01T00:00:00.000Z',
})

describe('cancelled events in the calendar', () => {
  it('marks cancelled rows', () => {
    expect(mapCalendarEventRowToDisplay(row('cancelled')).cancelled).toBe(true)
    expect(mapCalendarEventRowToDisplay(row('confirmed')).cancelled).toBe(false)
  })

  it('marks meetings the person declined and shows them in their own way', () => {
    const declined = mapCalendarEventRowToDisplay({ ...row('confirmed'), response_status: 'declined' })

    expect(declined.declined).toBe(true)
    expect(mapCalendarEventRowToDisplay({ ...row('confirmed'), response_status: 'accepted' }).declined).toBe(false)
    expect(mapToScheduleXEvent(declined)._options?.additionalClasses).toEqual(['is-declined'])
    expect(mapToScheduleXEvent({ ...declined, cancelled: true })._options?.additionalClasses).toEqual(['is-cancelled'])
  })

  it('gives cancelled events their own class and makes them read-only', () => {
    const event = mapToScheduleXEvent({ ...mapCalendarEventRowToDisplay(row('cancelled')), source: 'internal' }, ['x'])
    expect(event._options?.additionalClasses).toEqual(['x', 'is-cancelled'])
    expect(event._options?.disableDND).toBe(true)
  })
})
