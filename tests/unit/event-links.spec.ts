import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEventDisplay } from '@entities/calendar'

const state = vi.hoisted(() => ({ accounts: [] as Array<{ id: string; email: string }>, demo: false }))
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => state }))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => state.demo }))

import { useEventLinks } from '@entities/calendar/composables/event-links'

const MEET = 'https://meet.google.com/abc-defg-hij'
const ORIGINAL = 'https://www.google.com/calendar/event?eid=abc123'

const event = (overrides: Partial<CalendarEventDisplay> = {}): CalendarEventDisplay => ({
  id: 'e1',
  title: 'Client call',
  start_at: '2026-10-22T10:00:00.000Z',
  end_at: '2026-10-22T11:00:00.000Z',
  all_day: false,
  source: 'google',
  sourceAccountId: 'acc-home',
  html_link: ORIGINAL,
  meeting_url: MEET,
  ...overrides,
})

const chosenAccount = (link: string | null | undefined) => (link ? new URL(link).searchParams.get('Email') : null)

describe('useEventLinks', () => {
  beforeEach(() => {
    state.demo = false
    state.accounts = [
      { id: 'acc-work', email: 'work@acme.com' },
      { id: 'acc-home', email: 'me@gmail.com' },
    ]
  })

  it('opens Meet and the original event in the account the event came from', () => {
    const { meetingLinkOf, originalLinkOf } = useEventLinks()

    expect(chosenAccount(meetingLinkOf(event())?.url)).toBe('me@gmail.com')
    expect(meetingLinkOf(event())?.label).toBe('Google Meet')
    expect(chosenAccount(originalLinkOf(event()))).toBe('me@gmail.com')
    expect(chosenAccount(meetingLinkOf(event({ sourceAccountId: 'acc-work' }))?.url)).toBe('work@acme.com')
  })

  it('keeps the plain links when the account is not connected any more', () => {
    const { meetingLinkOf, originalLinkOf } = useEventLinks()
    const orphan = event({ sourceAccountId: 'acc-removed' })

    expect(meetingLinkOf(orphan)?.url).toBe(MEET)
    expect(originalLinkOf(orphan)).toBe(ORIGINAL)
  })

  it('keeps the plain Meet link of an own event, which has no Google account', () => {
    const own = event({ source: 'internal', sourceAccountId: 'internal_u1', html_link: undefined })

    expect(useEventLinks().meetingLinkOf(own)?.url).toBe(MEET)
    expect(useEventLinks().originalLinkOf(own)).toBeNull()
  })

  it('keeps the plain links in the demo, where the accounts are made up', () => {
    state.demo = true
    const { meetingLinkOf, originalLinkOf } = useEventLinks()

    expect(meetingLinkOf(event())?.url).toBe(MEET)
    expect(originalLinkOf(event())).toBe(ORIGINAL)
  })

  it('returns nothing for an event without a meeting or with an unsafe original link', () => {
    const { meetingLinkOf, originalLinkOf } = useEventLinks()

    expect(meetingLinkOf(event({ meeting_url: undefined }))).toBeNull()
    expect(originalLinkOf(event({ html_link: 'javascript:alert(1)' }))).toBeNull()
  })
})
