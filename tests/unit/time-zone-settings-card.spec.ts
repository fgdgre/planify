import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const setting = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@features/settings/composables/time-zone', () => ({ useTimeZoneSetting: () => setting.current }))

import TimeZoneSettings from '@features/settings/components/TimeZoneSettings.vue'

const OPTIONS = [
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (UTC+9)' },
  { value: 'Europe/Kyiv', label: 'Europe/Kyiv (UTC+2)' },
]

const SupaDropdown = defineComponent({
  props: { modelValue: String, items: { type: Array<{ value: string; label: string }>, default: () => [] }, disabled: Boolean, testId: String },
  emits: ['update:modelValue'],
  setup: (props, { emit }) => () =>
    h(
      'select',
      {
        'data-testid': props.testId,
        value: props.modelValue,
        disabled: props.disabled,
        onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLSelectElement).value),
      },
      props.items.map((item) => h('option', { value: item.value, selected: item.value === props.modelValue }, item.label)),
    ),
})

const useSetting = (overrides: Record<string, unknown> = {}) => {
  const save = vi.fn()
  setting.current = {
    timeZone: ref('Europe/Kyiv'),
    isSaved: ref(false),
    differsFromDevice: ref(false),
    deviceZone: 'Europe/Kyiv',
    deviceLabel: 'Europe/Kyiv (UTC+2)',
    options: ref(OPTIONS),
    loading: ref(false),
    save,
    ...overrides,
  }
  return save
}

const mountCard = () => mount(TimeZoneSettings, { global: { stubs: { ...formStubs, SupaDropdown } } })

describe('TimeZoneSettings', () => {
  beforeEach(() => {
    setting.current = null
  })

  it('shows the zone in use and offers every zone', () => {
    useSetting()
    const select = mountCard().find('[data-testid="time-zone-select"]')

    expect((select.element as HTMLSelectElement).value).toBe('Europe/Kyiv')
    expect(select.findAll('option').map((option) => option.text())).toEqual(['Asia/Tokyo (UTC+9)', 'Europe/Kyiv (UTC+2)'])
  })

  it('saves the zone that is picked', async () => {
    const save = useSetting()

    await mountCard().find('[data-testid="time-zone-select"]').setValue('Asia/Tokyo')

    expect(save).toHaveBeenCalledWith('Asia/Tokyo')
  })

  it('says the device is followed while nothing is saved', () => {
    useSetting()
    const card = mountCard()

    expect(card.find('[data-testid="time-zone-status"]').text()).toContain('Following this device')
    expect(card.find('[data-testid="time-zone-device-hint"]').exists()).toBe(false)
  })

  it('says the zone is saved once it is', () => {
    useSetting({ isSaved: ref(true) })

    expect(mountCard().find('[data-testid="time-zone-status"]').text()).toContain('Saved for your account')
  })

  it('offers the device zone when the saved one differs', async () => {
    const save = useSetting({ timeZone: ref('Asia/Tokyo'), isSaved: ref(true), differsFromDevice: ref(true) })
    const card = mountCard()

    expect(card.find('[data-testid="time-zone-device-hint"]').text()).toContain('Europe/Kyiv (UTC+2)')
    await card.find('[data-testid="time-zone-use-device"]').trigger('click')

    expect(save).toHaveBeenCalledWith('Europe/Kyiv')
  })

  it('locks the controls while a save is running', () => {
    useSetting({ isSaved: ref(true), differsFromDevice: ref(true), loading: ref(true) })
    const card = mountCard()

    expect(card.find('[data-testid="time-zone-select"]').attributes('disabled')).toBeDefined()
    expect(card.find('[data-testid="time-zone-use-device"]').attributes('disabled')).toBeDefined()
  })
})
