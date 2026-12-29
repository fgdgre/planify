import { computed, nextTick, onMounted, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed, DEMO_USER_ID } from '@shared/api/demo/seed'

for (const [name, value] of Object.entries({ computed, defineStore, nextTick, onMounted, ref, storeToRefs })) vi.stubGlobal(name, value)

let db = createFakeClient(createSeed(new Date()))
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: DEMO_USER_ID } }) }))
vi.mock('@features/event-templates', () => import('../../app/features/event-templates/helpers/template-form'))
vi.mock('@entities/calendar', async () => ({
  ...(await vi.importActual<object>('../../app/entities/calendar/helpers/event-days')),
  RepeatField: (await import('../../app/entities/calendar/components/RepeatField.vue')).default,
}))

const { useEventTemplates } = await import('../../app/features/event-templates/composables/event-templates')
const { emptyTemplate, formOf, lengthLabel, templateErrors, templateFromEvent, templateTime } = await import('../../app/features/event-templates/helpers/template-form')
const { templateFromForm } = await import('../../app/widgets/calendar/helpers/template-from-form')
const { default: SupaChoices } = await import('../../app/shared/ui/segmented/SupaChoices.vue')
const { default: RepeatField } = await import('../../app/entities/calendar/components/RepeatField.vue')

const event = { id: 'e1', title: 'Review', start_at: new Date(2027, 0, 4, 9, 30).toISOString(), end_at: new Date(2027, 0, 4, 10, 15).toISOString(), all_day: false, source: 'google' as const }

describe('event templates', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    db = createFakeClient(createSeed(new Date()))
  })

  it('are added, changed and deleted', async () => {
    const { load, remove, save, templates } = useEventTemplates()
    await load()
    const before = templates.value.length

    await save({ ...emptyTemplate(), name: ' Gym ', title: 'Gym', startTime: '18:00' })
    const gym = templates.value.find(({ name }) => name === 'Gym')!
    expect(gym).toMatchObject({ start_time: '18:00', note_id: null, priority: null })

    await save({ ...formOf(gym), title: 'Gym with Sam', note: 'new', noteContent: '<p>Plan</p>' })
    expect(templates.value.find(({ id }) => id === gym.id)).toMatchObject({ title: 'Gym with Sam', note_content: '<p>Plan</p>' })

    await remove(gym.id)
    expect(templates.value).toHaveLength(before)
  })

  it('switching the kind of note drops the other one', async () => {
    const { save, templates } = useEventTemplates()
    await save({ ...emptyTemplate(), name: 'A', title: 'A', note: 'none', noteId: 'n1', noteTitle: 'x', noteContent: 'y' })
    expect(templates.value.find(({ name }) => name === 'A')).toMatchObject({ note_id: null, note_title: null, note_content: null })
  })

  it('need a name, a title and the chosen note', () => {
    expect(Object.keys(templateErrors({ ...emptyTemplate(), note: 'linked' }))).toEqual(['name', 'title', 'note'])
    expect(templateErrors({ ...emptyTemplate(), name: 'A', title: 'B' })).toEqual({})
  })

  it('are made from any event, with the text of Google as plain text', () => {
    expect(templateFromEvent({ ...event, description: '<p>One</p><p>Two &amp; <b>three</b></p>' })).toMatchObject({
      id: null, name: 'Review', title: 'Review', description: 'One\nTwo & three', startTime: '09:30', minutes: 45, note: 'none',
    })
    expect(templateFromEvent({ ...event, all_day: true, start_at: '2027-01-04T00:00:00Z', end_at: '2027-01-06T00:00:00Z' })).toMatchObject({ allDay: true, minutes: 2880, startTime: '' })
    expect(templateFromEvent({ ...event, description: 'a < b' }).description).toBe('a < b')
  })

  it('name their length in words', () => {
    expect([15, 60, 90, 1440, 2880].map(lengthLabel)).toEqual(['15 min', '1 h', '1 h 30 min', '1 day', '2 days'])
  })
})

describe('a template from a half-written event', () => {
  const day = new Date(2027, 0, 6)
  const form = { title: 'Gym', description: 'Bring water', location: 'Club', date: { start: day, end: day }, all_day: false, startTime: '18:00', endTime: '19:30', priority: 'high' as const, repeat: 'RRULE:FREQ=DAILY', showNoteForm: false, noteId: '', noteTitle: '', noteContent: '' }

  it('takes over everything except the date', () => {
    expect(templateFromForm(form)).toMatchObject({ id: null, name: 'Gym', title: 'Gym', description: 'Bring water', location: 'Club', allDay: false, startTime: '', minutes: 90, repeat: 'RRULE:FREQ=DAILY', priority: 'high', note: 'none' })
    expect(templateFromForm({ ...form, all_day: true, date: { start: day, end: new Date(2027, 0, 7) } })).toMatchObject({ allDay: true, minutes: 2880 })
  })

  it('keeps the note, but not a title Planify made up', () => {
    const written = { ...form, showNoteForm: true, noteTitle: 'Note Gym (Jan 6, 2027)', noteContent: '<p>Plan</p>' }
    expect(templateFromForm(written)).toMatchObject({ note: 'new', noteTitle: '', noteContent: '<p>Plan</p>' })
    expect(templateFromForm({ ...written, noteTitle: 'Training' })).toMatchObject({ noteTitle: 'Training' })
    expect(templateFromForm({ ...written, noteId: 'n1' })).toMatchObject({ note: 'linked', noteId: 'n1', noteContent: '' })
  })

  it('says how long an event takes', () => {
    expect(templateTime({ allDay: false, minutes: 45, startTime: '' })).toBe('45 min')
    expect(templateTime({ allDay: false, minutes: 90, startTime: '18:00' })).toBe('1 h 30 min, usually at 18:00')
    expect(templateTime({ allDay: true, minutes: 1440, startTime: '' })).toBe('1 day')
  })
})

describe('the repeat field', () => {
  const show = (modelValue: string | null) => {
    const field = mount(RepeatField, {
      props: { modelValue, start: new Date(2027, 0, 6), 'onUpdate:modelValue': (value: unknown) => field.setProps({ modelValue: value as string | null }) },
      global: { components: { SupaChoices }, stubs: { SupaIcon: true } },
    })
    return field
  }

  it('starts a weekly event on the day of the event and never loses the last day', async () => {
    const field = show(null)
    await field.get('[data-testid="repeat-WEEKLY-1"]').trigger('click')
    expect(field.props('modelValue')).toBe('RRULE:FREQ=WEEKLY;BYDAY=WE')

    await field.get('[data-testid="repeat-day-MO"]').trigger('click')
    expect(field.props('modelValue')).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE')
    await field.get('[data-testid="repeat-day-MO"]').trigger('click')
    await field.get('[data-testid="repeat-day-WE"]').trigger('click')
    expect(field.props('modelValue')).toBe('RRULE:FREQ=WEEKLY;BYDAY=WE')

    await field.get('[data-testid="repeat-none"]').trigger('click')
    expect(field.props('modelValue')).toBeNull()
  })
})
