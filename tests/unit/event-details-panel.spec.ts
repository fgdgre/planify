import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const accounts = vi.hoisted(() => [
  { id: 'acc-work', email: 'work@acme.com' },
  { id: 'acc-home', email: 'me@gmail.com' },
])
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => ({ accounts }) }))

import EventDetailsPanel from '@entities/calendar/components/EventDetailsPanel.vue'
import SupaTabButton from '@shared/ui/tab-button/SupaTabButton.vue'
import type { CalendarEventDisplay } from '@entities/calendar'

const event = (source: 'internal' | 'google'): CalendarEventDisplay => ({
  id: 'e1', title: 'Studio review', start_at: '2026-10-22T10:00:00.000Z', end_at: '2026-10-22T11:00:00.000Z', all_day: false, source,
})
const note = { id: 'n1', title: 'Existing note', content: '<p>x</p>' }

const mountPanel = (props: Record<string, unknown>) =>
  mount(EventDetailsPanel, {
    props,
    global: { stubs: { Icon: true, SupaRichText: true }, components: { SupaTabButton } },
  })

const addNoteButton = (wrapper: ReturnType<typeof mountPanel>) =>
  wrapper.findAll('button').find((b) => b.text().includes('Add note'))

describe('EventDetailsPanel Add note', () => {
  it('shows Add note for an own event in view mode', () => {
    expect(addNoteButton(mountPanel({ selectedEvent: event('internal'), showAddNote: true }))).toBeDefined()
  })

  it('shows Add note for a Google event even when it already has notes', () => {
    const wrapper = mountPanel({ selectedEvent: event('google'), eventNotes: [note], showAddNote: true, showActions: true })

    expect(wrapper.text()).toContain('Existing note')
    expect(addNoteButton(wrapper)).toBeDefined()
    expect(wrapper.text()).not.toContain('Delete')
  })

  it('hides Add note while the note panel is open', () => {
    expect(addNoteButton(mountPanel({ selectedEvent: event('google'), showAddNote: false }))).toBeUndefined()
  })

  it('emits addNote when clicked', async () => {
    const wrapper = mountPanel({ selectedEvent: event('google'), showAddNote: true })
    await addNoteButton(wrapper)!.trigger('click')

    expect(wrapper.emitted('addNote')).toHaveLength(1)
  })
})

describe('EventDetailsPanel Google links', () => {
  const googleEvent = (sourceAccountId: string): CalendarEventDisplay => ({
    ...event('google'),
    end_at: '2099-01-01T10:00:00.000Z',
    sourceAccountId,
    html_link: 'https://www.google.com/calendar/event?eid=abc123',
    meeting_url: 'https://meet.google.com/abc-defg-hij',
  })

  const hrefs = (wrapper: ReturnType<typeof mountPanel>) => ({
    join: wrapper.find('[data-testid="event-join-meeting"]').attributes('href'),
    original: wrapper.findAll('a').find((a) => a.text().includes('Link to original event'))?.attributes('href'),
  })

  const chosenAccount = (link?: string) => (link ? new URL(link).searchParams.get('Email') : null)

  it('opens Meet and the original event in the account the event came from', () => {
    const { join, original } = hrefs(mountPanel({ selectedEvent: googleEvent('acc-home') }))

    expect(chosenAccount(join)).toBe('me@gmail.com')
    expect(chosenAccount(original)).toBe('me@gmail.com')
  })

  it('keeps the plain links when the account is not connected any more', () => {
    expect(hrefs(mountPanel({ selectedEvent: googleEvent('acc-removed') }))).toEqual({
      join: 'https://meet.google.com/abc-defg-hij',
      original: 'https://www.google.com/calendar/event?eid=abc123',
    })
  })
})
