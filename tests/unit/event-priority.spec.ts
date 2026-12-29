import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'

for (const [name, value] of Object.entries({ computed, ref, defineStore, storeToRefs })) vi.stubGlobal(name, value)

const upsert = vi.fn()
const rpc = vi.fn()
const showErrorToast = vi.fn()
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: () => ({ upsert }), rpc }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast, showSuccessToast: vi.fn() }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: 'u1' } }) }))
vi.mock('@entities/calendar', async () => ({
  PRESET_COLORS: [],
  INTERNAL_CALENDAR_COLOR: {},
  ...(await vi.importActual<object>('../../app/entities/calendar/helpers/filters')),
}))

const { userPreferencesSchema } = await import('@features/settings/schemas/preferences')
const { useSettingsStore } = await import('@features/settings/stores/settings')
const { usePriorities } = await import('@features/settings/composables/priorities')
const { useEventPriority } = await import('@entities/calendar/composables/event-priority')
const { default: EventPriorityField } = await import('@entities/calendar/components/EventPriorityField.vue')
const { default: PriorityMark } = await import('@entities/calendar/components/PriorityMark.vue')

const google = (priority: string | null = null) => ({ is_internal: false, google_account_id: 'acc-1', priority })
const own = { is_internal: true, google_account_id: null, priority: null }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  upsert.mockResolvedValue({ error: null })
  rpc.mockResolvedValue({ data: 1, error: null })
  useSettingsStore().setUserPreferences({ eventsColors: {}, timeZone: 'Europe/Kyiv', priorities: { 'acc-1': 'high' } })
})

describe('the priority of an event', () => {
  it('is its own, then the one of its account, then normal', () => {
    const { priorityOf } = usePriorities()

    expect(priorityOf(google('low'))).toBe('low')
    expect(priorityOf(google())).toBe('high')
    expect(priorityOf(own)).toBe('normal')
  })

  it('saves the default of one account and keeps the others', async () => {
    await usePriorities().saveDefault('internal', 'low')

    expect(upsert.mock.calls[0]![0].preferences).toMatchObject({ timeZone: 'Europe/Kyiv', priorities: { 'acc-1': 'high', internal: 'low' } })
  })

  it('a broken default does not break the other settings', () => {
    const parsed = userPreferencesSchema.parse({ eventsColors: {}, priorities: { a: 'huge' } })
    expect(parsed.priorities).toBeUndefined()
  })

  it('is changed for one date or the whole series', async () => {
    expect(await useEventPriority().setPriority('e1', 'high', true)).toBe(true)
    expect(rpc).toHaveBeenCalledWith('set_event_priority', { target_event_id: 'e1', new_priority: 'high', whole_series: true })
  })

  it('says when it could not be changed', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'offline' } })
    expect(await useEventPriority().setPriority('e1', 'high', false)).toBe(false)
    rpc.mockResolvedValueOnce({ data: 0, error: null })
    expect(await useEventPriority().setPriority('e1', 'high', false)).toBe(false)
    expect(showErrorToast).toHaveBeenCalledTimes(2)
  })
})

describe('choosing a priority in the event panel', () => {
  const stubs = {
    SupaIcon: true,
    SupaDropdown: { props: ['items', 'modelValue'], emits: ['update:modelValue'], template: '<div data-testid="menu"><slot name="menuTrigger" /></div>' },
    SupaSegmented: { props: ['options', 'modelValue'], emits: ['update:modelValue'], template: '<div data-testid="scope" />' },
  }
  const show = (props: object) => mount(EventPriorityField, { props: { chosen: undefined, fallback: 'normal', effective: 'normal', repeats: false, ...props } as never, global: { stubs } })

  it('names the priority that counts and offers to go back to the default', async () => {
    const field = show({ chosen: 'high', effective: 'high' })
    const menu = field.getComponent('[data-testid="menu"]') as never as { props: (name: string) => { value: string; hint?: string }[]; vm: { $emit: (name: string, value: string) => void } }

    expect(field.text()).toContain('High priority')
    expect(menu.props('items').map(({ value }) => value)).toEqual(['high', 'normal', 'low', 'default'])
    menu.vm.$emit('update:modelValue', 'default')
    expect(field.emitted('change')).toEqual([[null, false]])
  })

  it('a repeating event changes on all dates unless one is chosen', async () => {
    const field = show({ repeats: true })
    const menu = field.getComponent('[data-testid="menu"]').vm as never as { $emit: (name: string, value: string) => void }
    const scope = field.getComponent('[data-testid="scope"]').vm as never as { $emit: (name: string, value: string) => void }

    menu.$emit('update:modelValue', 'low')
    scope.$emit('update:modelValue', 'one')
    menu.$emit('update:modelValue', 'high')
    expect(field.emitted('change')).toEqual([['low', true], ['high', false]])
    expect(show({}).find('[data-testid="scope"]').exists()).toBe(false)
  })

  it('only high and low get a mark', () => {
    const mark = (priority: string) => mount(PriorityMark, { props: { priority } as never, global: { stubs } })
    expect(mark('high').text()).toBe('High priority')
    expect(mark('low').text()).toBe('Low priority')
    expect(mark('normal').find('span').exists()).toBe(false)
  })
})
