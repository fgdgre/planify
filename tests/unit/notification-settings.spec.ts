import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { formStubs } from './helpers/form-stubs'

const link = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@features/integrations/telegram/composables/telegram-link', () => ({ useTelegramLink: () => link.current }))

const browser = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@features/integrations/browser/composables/browser-link', () => ({ useBrowserLink: () => browser.current }))

const preferences = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@entities/notification', async () => ({
  ...(await import('@entities/notification/constants/types')),
  useNotificationPreferences: () => preferences.current,
}))
vi.mock('@entities/user', async () => {
  const { defineStore } = await import('pinia')
  const { ref } = await import('vue')
  return { useUserStore: defineStore('user', () => ({ user: ref({ id: 'user-1' }) })) }
})

import NotificationSettings from '@widgets/settings/components/NotificationSettings.vue'

const OPTIONS = [
  { minutes: 5, label: '5 min', checked: false, disabled: false },
  { minutes: 10, label: '10 min', checked: true, disabled: false },
  { minutes: 15, label: '15 min', checked: false, disabled: true },
  { minutes: 60, label: '1 hour', checked: true, disabled: false },
]

const DETAILS = [
  { value: 'location', label: 'Location', checked: true, disabled: false },
  { value: 'organizer', label: 'Organizer', checked: false, disabled: false },
  { value: 'notes', label: 'Notes', checked: true, disabled: true },
]

const NOTIFICATIONS = [
  { value: 'event_created', label: 'New events', checked: true, disabled: false },
  { value: 'event_cancelled', label: 'Cancelled events', checked: false, disabled: false },
  { value: 'event_deleted', label: 'Deleted events', checked: false, disabled: true },
]

const SupaCheckbox = defineComponent({
  props: { modelValue: Boolean, label: String, disabled: Boolean, testId: String },
  emits: ['update:modelValue'],
  setup: (props, { emit }) => () =>
    h('label', [
      h('input', {
        type: 'checkbox',
        'data-testid': props.testId,
        checked: props.modelValue,
        disabled: props.disabled,
        onChange: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).checked),
      }),
      props.label,
    ]),
})

const useLink = (overrides: Record<string, unknown> = {}) => {
  const actions = { load: vi.fn(), connect: vi.fn(), toggleLead: vi.fn(), toggleDetail: vi.fn(), setNotifications: vi.fn(), disconnect: vi.fn() }
  link.current = {
    status: ref({ linked: false, username: null, leadMinutes: [15] }),
    connectUrl: ref(null),
    leadOptions: ref(OPTIONS),
    detailOptions: ref(DETAILS),
    notificationOptions: ref(NOTIFICATIONS),
    isLoading: ref(false),
    isBusy: ref(false),
    error: ref(null),
    ...actions,
    ...overrides,
  }
  return actions
}

const useBrowser = (overrides: Record<string, unknown> = {}) => {
  const actions = { load: vi.fn(), turnOn: vi.fn(), turnOff: vi.fn(), remove: vi.fn(), sendTest: vi.fn(), setNotifications: vi.fn() }
  browser.current = {
    state: ref('off'),
    otherBrowsers: ref([]),
    options: ref([
      { value: 'event_created', checked: false, disabled: false },
      { value: 'event_cancelled', checked: true, disabled: false },
    ]),
    isBusy: ref(false),
    isTestSent: ref(false),
    error: ref(null),
    ...actions,
    ...overrides,
  }
  return actions
}

const useSwitches = (overrides: Record<string, boolean> = {}) => {
  const setSwitches = vi.fn()
  const switches = ref({ event_created: true, event_invited: true, event_moved: true, event_cancelled: true, event_deleted: true, account_connected: true, account_disconnected: true, account_reconnect: true, preferences_updated: true, ...overrides })
  preferences.current = { switches, loading: ref(false), error: ref(null), load: vi.fn(), setSwitches }
  return { setSwitches }
}

const mountCard = () => mount(NotificationSettings, { global: { stubs: { ...formStubs, SupaCheckbox } } })

describe('NotificationSettings', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSwitches()
    useBrowser()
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
    const { disconnect } = useLink({ status: ref({ linked: true, username: 'ivan', leadMinutes: [30] }) })
    const card = mountCard()

    expect(card.find('[data-testid="telegram-status"]').text()).toContain('Connected as @ivan')
    expect(card.find('[data-testid="telegram-connect"]').exists()).toBe(false)

    await card.find('[data-testid="telegram-disconnect"]').trigger('click')
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('says connected when the account has no username', () => {
    useLink({ status: ref({ linked: true, username: null, leadMinutes: [15] }) })

    expect(mountCard().find('[data-testid="telegram-status"]').text()).toBe('Connected.')
  })

  it('offers every reminder time and marks the ones in use', () => {
    useLink()
    const boxes = mountCard().findAll('[data-testid^="telegram-lead-"]')

    expect(boxes.map((box) => box.attributes('data-testid'))).toEqual(['telegram-lead-5', 'telegram-lead-10', 'telegram-lead-15', 'telegram-lead-60'])
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([false, true, false, true])
    expect(boxes.map((box) => (box.element as HTMLInputElement).disabled)).toEqual([false, false, true, false])
  })

  it('shows the label of each reminder time', () => {
    useLink()

    expect(mountCard().find('[data-testid="telegram-leads"]').text()).toBe('5 min10 min15 min1 hour')
  })

  it('switches a reminder time when its box is clicked', async () => {
    const { toggleLead } = useLink()

    await mountCard().find('[data-testid="telegram-lead-5"]').setValue(true)

    expect(toggleLead).toHaveBeenCalledWith(5)
  })

  it('offers every message detail and marks the ones in use', () => {
    useLink()
    const boxes = mountCard().findAll('[data-testid^="telegram-detail-"]')

    expect(boxes.map((box) => box.attributes('data-testid'))).toEqual(['telegram-detail-location', 'telegram-detail-organizer', 'telegram-detail-notes'])
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([true, false, true])
    expect(boxes.map((box) => (box.element as HTMLInputElement).disabled)).toEqual([false, false, true])
  })

  it('switches a message detail when its box is clicked', async () => {
    const { toggleDetail } = useLink()

    await mountCard().find('[data-testid="telegram-detail-organizer"]').setValue(true)

    expect(toggleDetail).toHaveBeenCalledWith('organizer')
  })

  it('offers every notification type and marks the ones in use', () => {
    useLink()
    const boxes = mountCard().findAll('[data-testid^="telegram-notification-"]')

    expect(boxes.map((box) => box.attributes('data-testid'))).toEqual([
      'telegram-notification-event_created',
      'telegram-notification-event_cancelled',
      'telegram-notification-event_deleted',
    ])
    expect(boxes.map((box) => (box.element as HTMLInputElement).checked)).toEqual([true, false, false])
    expect(boxes.map((box) => (box.element as HTMLInputElement).disabled)).toEqual([false, false, true])
  })

  it('switches a notification type when its box is clicked', async () => {
    const { setNotifications } = useLink()

    await mountCard().find('[data-testid="telegram-notification-event_cancelled"]').setValue(true)

    expect(setNotifications).toHaveBeenCalledWith(['event_cancelled'], true)
  })

  it('lists the channels below what they send', () => {
    useLink()

    expect(mountCard().findAll('h3').map((heading) => heading.text())).toEqual(['Reminders', 'Changes', 'Notification channels'])
  })

  it('does not offer Telegram for a type that is off', () => {
    useLink()
    useSwitches({ event_created: false })
    const box = mountCard().find<HTMLInputElement>('[data-testid="telegram-notification-event_created"]').element

    expect(box.checked).toBe(false)
    expect(box.disabled).toBe(true)
  })

  it('switches a type for the signed-in user', async () => {
    useLink()
    const { setSwitches } = useSwitches()
    await mountCard().find('[data-testid="notification-event_invited"]').setValue(false)

    expect(setSwitches).toHaveBeenCalledWith('user-1', { event_invited: false })
  })

  it('opens a group of types on demand and says how much of it is on', async () => {
    useLink()
    useSwitches({ account_connected: false })
    const card = mountCard()
    const accounts = card.get('[data-testid="notification-group-accounts"]')

    expect(accounts.text()).toContain('2 of 3')
    expect(card.find('[data-testid="notification-account_connected"]').exists()).toBe(false)

    await accounts.get('button').trigger('click')
    expect(card.find('[data-testid="notification-account_connected"]').exists()).toBe(true)
  })

  it('turns a whole group on, or off when all of it is on', async () => {
    const { setNotifications } = useLink()
    const { setSwitches } = useSwitches({ account_connected: false })
    const card = mountCard()

    await card.get('[data-testid="notification-all-accounts"]').trigger('change')
    expect(setSwitches).toHaveBeenCalledWith('user-1', { account_connected: true, account_disconnected: true, account_reconnect: true })

    await card.get('[data-testid="notification-all-settings"]').setValue(false)
    expect(setSwitches).toHaveBeenLastCalledWith('user-1', { preferences_updated: false })

    await card.get('[data-testid="telegram-all-events"]').trigger('change')
    expect(setNotifications).toHaveBeenCalledWith(['event_created', 'event_cancelled'], true)
  })

  it('shows Loading until the status has loaded and keeps Connect off', () => {
    useLink({ status: ref(null), isLoading: ref(true) })
    const card = mountCard()

    expect(card.find('[data-testid="telegram-status"]').text()).toBe('Loading...')
    expect(card.find('[data-testid="telegram-connect"]').attributes('disabled')).toBeDefined()
  })

  it('shows what went wrong', () => {
    useLink({ error: ref('Telegram is not available in the demo.') })

    expect(mountCard().find('[data-testid="telegram-error"]').text()).toBe('Telegram is not available in the demo.')
  })

  it('shows no error line when nothing went wrong', () => {
    useLink()

    expect(mountCard().find('[data-testid="telegram-error"]').exists()).toBe(false)
  })

  describe('this browser', () => {
    beforeEach(() => useLink())

    it('turns on for the signed-in user', async () => {
      const { load, turnOn } = useBrowser()
      const card = mountCard()
      expect(load).toHaveBeenCalledTimes(1)
      expect(card.find('[data-testid="browser-test"]').exists()).toBe(false)

      await card.get('[data-testid="browser-on"]').trigger('click')
      expect(turnOn).toHaveBeenCalledWith('user-1')
    })

    it('says that it waits, because the first time takes some seconds', () => {
      useBrowser({ state: ref('waiting'), isBusy: ref(true) })
      expect(mountCard().get('[data-testid="browser-status"]').text()).toContain('Waiting for your browser')
    })

    it('offers a test and a way to turn off once it is on', async () => {
      const { sendTest, turnOff } = useBrowser({ state: ref('on') })
      const card = mountCard()

      await card.get('[data-testid="browser-test"]').trigger('click')
      await card.get('[data-testid="browser-off"]').trigger('click')
      expect(sendTest).toHaveBeenCalledTimes(1)
      expect(turnOff).toHaveBeenCalledTimes(1)
      expect(card.find('[data-testid="browser-on"]').exists()).toBe(false)
    })

    it('tells how to allow it when it is blocked, and offers nothing when it is impossible', () => {
      useBrowser({ state: ref('blocked') })
      expect(mountCard().get('[data-testid="browser-status"]').text()).toContain('allow notifications for Planify')

      useBrowser({ state: ref('unsupported') })
      expect(mountCard().find('[data-testid="browser-on"]').exists()).toBe(false)
    })

    it('lists the other browsers and removes one', async () => {
      const { remove } = useBrowser({ otherBrowsers: ref([{ id: 'b', label: 'Edge on Windows', isThis: false }]) })
      const other = mountCard().get('[data-testid="other-browser"]')
      expect(other.text()).toContain('Edge on Windows')

      await other.get('button').trigger('click')
      expect(remove).toHaveBeenCalledWith('b')
    })

    it('has its own column of types, apart from Telegram', async () => {
      const { setNotifications } = useBrowser()
      const card = mountCard()
      const created = card.get<HTMLInputElement>('[data-testid="browser-notification-event_created"]')
      expect(created.element.checked).toBe(false)
      expect(card.get<HTMLInputElement>('[data-testid="telegram-notification-event_created"]').element.checked).toBe(true)

      await created.setValue(true)
      expect(setNotifications).toHaveBeenCalledWith(['event_created'], true)
      await card.get('[data-testid="browser-all-events"]').trigger('change')
      expect(setNotifications).toHaveBeenLastCalledWith(['event_created', 'event_cancelled'], true)
    })

    it('shows what went wrong', () => {
      useBrowser({ error: ref('Turn it on again.') })
      expect(mountCard().get('[data-testid="browser-error"]').text()).toBe('Turn it on again.')
    })
  })
})
