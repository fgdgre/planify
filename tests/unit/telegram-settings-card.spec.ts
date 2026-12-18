import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const link = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@features/integrations/telegram/composables/telegram-link', () => ({ useTelegramLink: () => link.current }))

import TelegramSettings from '@features/integrations/telegram/components/TelegramSettings.vue'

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

const useLink = (overrides: Record<string, unknown> = {}) => {
  const actions = { load: vi.fn(), connect: vi.fn(), setLeadMinutes: vi.fn(), disconnect: vi.fn() }
  link.current = {
    status: ref({ linked: false, username: null, leadMinutes: 15 }),
    connectUrl: ref(null),
    isLoading: ref(false),
    isBusy: ref(false),
    error: ref(null),
    ...actions,
    ...overrides,
  }
  return actions
}

const mountCard = () => mount(TelegramSettings, { global: { stubs: { ...formStubs, SupaDropdown } } })

describe('TelegramSettings', () => {
  beforeEach(() => {
    link.current = null
  })

  it('loads the link status when it appears', () => {
    const { load } = useLink()
    mountCard()

    expect(load).toHaveBeenCalledTimes(1)
  })

  it('offers to connect while no chat is connected', async () => {
    const { connect } = useLink()
    const card = mountCard()

    expect(card.find('[data-testid="telegram-status"]').text()).toContain('Not connected')
    expect(card.find('[data-testid="telegram-disconnect"]').exists()).toBe(false)

    await card.find('[data-testid="telegram-connect"]').trigger('click')
    expect(connect).toHaveBeenCalledTimes(1)
  })

  it('shows the bot link while waiting for the chat', () => {
    useLink({ connectUrl: ref('https://t.me/PlanifyBot?start=token') })
    const open = mountCard().find('[data-testid="telegram-open"]')

    expect(open.attributes('href')).toBe('https://t.me/PlanifyBot?start=token')
    expect(open.attributes('target')).toBe('_blank')
    expect(open.attributes('rel')).toBe('noopener noreferrer')
  })

  it('hides the bot link when there is none', () => {
    useLink()

    expect(mountCard().find('[data-testid="telegram-open"]').exists()).toBe(false)
  })

  it('names the connected account and offers to disconnect', async () => {
    const { disconnect } = useLink({ status: ref({ linked: true, username: 'ivan', leadMinutes: 30 }) })
    const card = mountCard()

    expect(card.find('[data-testid="telegram-status"]').text()).toContain('Connected as @ivan')
    expect(card.find('[data-testid="telegram-connect"]').exists()).toBe(false)

    await card.find('[data-testid="telegram-disconnect"]').trigger('click')
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('says connected when the account has no username', () => {
    useLink({ status: ref({ linked: true, username: null, leadMinutes: 15 }) })

    expect(mountCard().find('[data-testid="telegram-status"]').text()).toBe('Connected.')
  })

  it('shows the reminder time in use and saves the one that is picked', async () => {
    const { setLeadMinutes } = useLink({ status: ref({ linked: true, username: 'ivan', leadMinutes: 30 }) })
    const select = mountCard().find('[data-testid="telegram-lead"]')

    expect((select.element as HTMLSelectElement).value).toBe('30')
    expect(select.findAll('option').map((option) => option.text())).toEqual([
      '5 minutes before',
      '10 minutes before',
      '15 minutes before',
      '30 minutes before',
      '1 hour before',
    ])

    await select.setValue('60')
    expect(setLeadMinutes).toHaveBeenCalledWith(60)
  })

  it('keeps the controls off until the status has loaded', () => {
    useLink({ status: ref(null), isLoading: ref(true) })
    const card = mountCard()

    expect(card.find('[data-testid="telegram-status"]').text()).toBe('Loading...')
    expect(card.find('[data-testid="telegram-connect"]').attributes('disabled')).toBeDefined()
    expect(card.find('[data-testid="telegram-lead"]').attributes('disabled')).toBeDefined()
  })

  it('shows what went wrong', () => {
    useLink({ error: ref('Telegram is not available in the demo.') })

    expect(mountCard().find('[data-testid="telegram-error"]').text()).toBe('Telegram is not available in the demo.')
  })

  it('shows no error line when nothing went wrong', () => {
    useLink()

    expect(mountCard().find('[data-testid="telegram-error"]').exists()).toBe(false)
  })
})
