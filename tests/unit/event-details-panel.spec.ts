import { computed, ref, useTemplateRef } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { CalendarEventDisplay } from '@entities/calendar'

for (const [name, value] of Object.entries({ computed, ref, useIntervalFn, useTemplateRef })) vi.stubGlobal(name, value)

const accounts = vi.hoisted(() => [
  { id: 'acc-work', email: 'work@acme.com' },
  { id: 'acc-home', email: 'me@gmail.com' },
])
vi.mock('@entities/google-account', () => ({ useGoogleCalendarStore: () => ({ accounts }) }))

const context = { guests: ref<unknown[]>([]), overlaps: ref<unknown[]>([]), moved: ref<unknown>(null) }
vi.mock('@entities/calendar/composables/event-context', () => ({ useEventContext: () => context }))

const prefer = vi.fn(async () => true)
const keepBoth = vi.fn(async () => true)
vi.mock('@entities/calendar/composables/conflicts', () => ({ useConflicts: () => ({ isKept: () => false, loadOnce: async () => {}, keepBoth, prefer }) }))

const { default: EventDetailsPanel } = await import('@entities/calendar/components/EventDetailsPanel.vue')
const { default: EventActions } = await import('@entities/calendar/components/EventActions.vue')

const event = (over: Partial<CalendarEventDisplay> = {}): CalendarEventDisplay => ({
  id: 'e1', meeting_key: 'e1', title: 'Studio review', start_at: '2098-10-22T10:00:00.000Z', end_at: '2098-10-22T11:00:00.000Z', all_day: false, source: 'google', sourceAccountId: 'acc-home', ...over,
})
const note = { id: 'n1', title: 'Existing note', content: '<p>x</p>' } as never

const mountPanel = (props = {}) => mount(EventDetailsPanel, { props: { selectedEvent: event(), ...props }, global: { stubs: { SupaIcon: true, SupaRichText: true } } })

describe('the event panel', () => {
  beforeEach(() => {
    context.guests.value = []
    context.overlaps.value = []
    context.moved.value = null
  })

  it('adds the first note or another one', async () => {
    expect(mountPanel({ showAddNote: true }).get('[data-testid="event-add-note-link"]').text()).toBe('+ Add note')

    const panel = mountPanel({ showAddNote: true, eventNotes: [note] })
    await panel.get('[data-testid="event-add-note-link"]').trigger('click')
    expect(panel.text()).toContain('+ Add another note')
    expect(panel.emitted('addNote')).toHaveLength(1)
    expect(mountPanel({ showAddNote: false }).find('[data-testid="event-add-note-link"]').exists()).toBe(false)
  })

  it('shows who comes, me as You, and finds all events of a person', async () => {
    context.guests.value = [
      { email: 'anna@partner.example', name: 'Anna', response: 'accepted' },
      { email: 'me@gmail.com', name: 'Me', response: 'needsAction' },
      { email: 'tom@partner.example', name: null, response: 'declined' },
    ]
    const panel = mountPanel({ selectedEvent: event({ organizer_email: 'anna@partner.example', answer: 'needsAction', html_link: 'https://www.google.com/calendar/event?eid=1' }) })
    const people = panel.findAll('[data-testid="event-person"]')

    expect(people.map((person) => person.text())).toEqual(['AAnnaOrganizes', 'TPtom@partner.exampleNot going'])
    expect(panel.get('[data-testid="event-own-answer"]').text()).toContain('You have not answered')
    expect(panel.get('[data-testid="event-own-answer"] a').text()).toBe('Answer in Google')

    await people[1]!.trigger('click')
    expect(panel.emitted('showPerson')).toEqual([['tom@partner.example']])
  })

  it('warns about an overlap and says where a meeting was before', async () => {
    context.overlaps.value = [{ event: event({ id: 'e2', meeting_key: 'e2', title: 'Design sync', priority: 'high' }), minutes: 30 }]
    context.moved.value = { from: '2098-10-21T00:00:00Z', allDay: true }
    const panel = mountPanel()

    expect(panel.get('[data-testid="event-overlap"]').text()).toMatch(/Overlaps\s*Design sync\s*by 30 min.*Design sync” has the higher priority/s)
    expect(panel.get('[data-testid="event-moved"]').text()).toContain('21 Oct')
    await panel.get('[data-testid="event-overlap"] button').trigger('click')
    expect(panel.emitted('showEvent')).toEqual([['e2']])
  })

  it('changes the priority of the pair and tells the page about it', async () => {
    const other = event({ id: 'e2', meeting_key: 'e2', title: 'Design sync', priority: 'high' })
    context.overlaps.value = [{ event: other, minutes: 30 }]
    const EventConflict = { name: 'EventConflict', emits: ['prefer', 'keep'], template: '<i />' }
    const panel = mount(EventDetailsPanel, { props: { selectedEvent: event() }, global: { stubs: { SupaIcon: true, EventConflict } } })
    const box = panel.getComponent({ name: 'EventConflict' })

    await box.vm.$emit('prefer', 'this')
    await vi.waitFor(() => expect(panel.emitted('preferred')).toEqual([['high']]))
    expect(prefer).toHaveBeenCalledWith(event(), other, 'high')
    await box.vm.$emit('keep', true)
    expect(keepBoth).toHaveBeenCalledWith(event(), other, true)
  })
})

describe('one main button that fits the event', () => {
  const SupaButton = { props: ['color', 'testId'], template: '<button :data-testid="testId" :data-main="color === \'primary\'"><slot /></button>' }
  const mountActions = (over = {}, props = {}) => mount(EventActions, { props: { event: event(over), isOnCalendar: true, ...props }, global: { stubs: { SupaButton, SupaIcon: true, SupaDropdown: { props: ['items'], template: '<ul><li v-for="item in items">{{ item.label }}</li></ul>' } } } })
  const main = (over = {}) => {
    const actions = mountActions(over)
    return actions.find('[data-testid="event-join-meeting"]').exists() ? 'join' : actions.findAll('[data-main="true"]').map((button) => button.text()).join()
  }

  it('joins, edits, removes or adds a note', () => {
    const call = { meeting_url: 'https://meet.google.com/abc-defg-hij' }
    expect(main(call)).toBe('join')
    expect(main({ source: 'internal' })).toBe('Edit event')
    expect(main({ ...call, cancelled: true })).toBe('Remove from calendar')
    expect(main()).toBe('Add note')
    expect(mountActions({}, { hasNotes: true }).text()).not.toContain('Add note')
    expect(main({ ...call, start_at: '2020-01-01T10:00:00Z', end_at: '2020-01-01T11:00:00Z' })).toBe('Add note')
  })

  it('only own events can be copied or deleted', () => {
    expect(mountActions({ source: 'internal' }).text()).toContain('Delete')
    expect(mountActions({ source: 'internal' }).text()).toContain('Duplicate')
    expect(mountActions().text()).not.toContain('Delete')
  })

  it('opens Meet and Google in the account the event came from', () => {
    const links = { meeting_url: 'https://meet.google.com/abc-defg-hij', html_link: 'https://www.google.com/calendar/event?eid=abc123' }
    const hrefs = (over: object) => ['event-join-meeting', 'event-open-original'].map((id) => mountActions({ ...links, ...over }).get(`[data-testid="${id}"]`).attributes('href')!)

    expect(hrefs({}).map((href) => new URL(href).searchParams.get('Email'))).toEqual(['me@gmail.com', 'me@gmail.com'])
    expect(hrefs({ sourceAccountId: 'acc-removed' })).toEqual([links.meeting_url, links.html_link])
  })
})
