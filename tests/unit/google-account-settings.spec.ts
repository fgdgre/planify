import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const names = ref<Record<string, string>>({})
const settingsStore = { preferences: { eventsColors: { 'acc-2': { lightColors: { main: 'rgb(9, 9, 9)' } } } } }

vi.mock('@entities/calendar', () => ({ ACCOUNT_COLORS: [{ lightColors: { main: 'rgb(1, 1, 1)' } }, { lightColors: { main: 'rgb(2, 2, 2)' } }] }))
vi.mock('@features/settings', () => ({
  AccountNameField: { template: '<div data-testid="name-field" />' },
  DefaultPriorityField: { props: ['sourceId'], template: '<div data-testid="priority-field">{{ sourceId }}</div>' },
  useAccountNames: () => ({ nameOf: (account: { id: string; display_name: string | null }) => names.value[account.id] ?? account.display_name ?? '' }),
  useSettingsStore: () => settingsStore,
}))

import GoogleAccountSettings from '@widgets/settings/components/GoogleAccountSettings.vue'

const account = (n: number, fields: Record<string, unknown> = {}) => ({
  id: `acc-${n}`,
  email: `me${n}@work.test`,
  display_name: `Person ${n}`,
  picture_url: null,
  reconnect_needed_at: null,
  ...fields,
})

const SupaModal = defineComponent({
  props: { title: String },
  emits: ['close'],
  setup: (props, { slots }) => () => h('div', {}, [props.title, slots.default?.(), slots.actions?.()]),
})

const mountSettings = (props: Record<string, unknown> = {}) =>
  mount(GoogleAccountSettings, {
    props: { accounts: [], status: 'ready', isBusy: false, isConnecting: false, ...props } as never,
    global: { stubs: { ...formStubs, SupaModal, SupaSkeleton: { template: '<div data-testid="skeleton" />' } } },
  })

const find = (settings: ReturnType<typeof mountSettings>, id: string) => settings.find(`[data-testid="${id}"]`)

beforeEach(() => {
  names.value = {}
})

describe('GoogleAccountSettings', () => {
  it('shows placeholders while loading, without a button to connect', () => {
    const settings = mountSettings({ status: 'loading' })

    expect(find(settings, 'skeleton').exists()).toBe(true)
    expect(find(settings, 'google-connect').exists()).toBe(false)
    expect(find(settings, 'google-accounts-empty').exists()).toBe(false)
  })

  it('does not call a failed load an empty list', () => {
    const settings = mountSettings({ status: 'failed' })

    expect(find(settings, 'google-accounts-empty').exists()).toBe(false)
    expect(settings.text()).toContain('Could not load')
  })

  it('says when there are no accounts yet and connects one', async () => {
    const settings = mountSettings()

    expect(find(settings, 'google-accounts-empty').exists()).toBe(true)
    await find(settings, 'google-connect').trigger('click')
    expect(settings.emitted('connect')).toHaveLength(1)
  })

  it('names the maximum instead of the button when three are connected', () => {
    const settings = mountSettings({ accounts: [account(1), account(2), account(3)] })

    expect(find(settings, 'google-connect').exists()).toBe(false)
    expect(find(settings, 'google-accounts-maximum').text()).toContain('maximum')
  })

  it('shows the name used in Planify, the email, the initial and the color', () => {
    names.value = { 'acc-1': 'Work' }
    const settings = mountSettings({ accounts: [account(1), account(2)] })
    const first = find(settings, 'google-account-acc-1')

    expect(first.text()).toContain('Work')
    expect(first.text()).toContain('me1@work.test')
    expect(first.get('[data-testid="google-account-initial"]').text()).toBe('W')
    expect(first.get('[data-testid="google-account-color"]').attributes('style')).toContain('rgb(1, 1, 1)')
    expect(find(settings, 'google-account-acc-2').get('[data-testid="google-account-color"]').attributes('style')).toContain('rgb(9, 9, 9)')
  })

  it('falls back to the initial when the picture does not load', async () => {
    const settings = mountSettings({ accounts: [account(1, { picture_url: 'https://lh3.googleusercontent.com/a' })] })
    expect(find(settings, 'google-account-initial').exists()).toBe(false)

    await settings.get('img').trigger('error')
    expect(find(settings, 'google-account-initial').exists()).toBe(true)
  })

  it('asks to reconnect only the account that needs it', async () => {
    const settings = mountSettings({ accounts: [account(1), account(2, { reconnect_needed_at: '2026-12-26T10:00:00.000Z' })] })

    expect(find(settings, 'google-reconnect-acc-1').exists()).toBe(false)
    expect(find(settings, 'google-account-acc-1').text()).toContain('Connected')
    expect(find(settings, 'google-account-acc-2').text()).toContain('Planify can no longer read this calendar.')

    await find(settings, 'google-reconnect-acc-2').trigger('click')
    expect(settings.emitted('connect')).toHaveLength(1)
  })

  it('asks before it disconnects', async () => {
    const settings = mountSettings({ accounts: [account(1)] })
    await find(settings, 'google-disconnect-acc-1').trigger('click')

    expect(settings.emitted('disconnect')).toBeUndefined()
    expect(find(settings, 'google-disconnect-dialog').text()).toContain('me1@work.test')

    const confirm = find(settings, 'google-disconnect-confirm')
    expect(confirm.attributes('data-track')).toBe('settings_disconnect_google')
    await confirm.trigger('click')

    expect(settings.emitted('disconnect')).toEqual([['acc-1']])
    expect(find(settings, 'google-disconnect-dialog').exists()).toBe(false)
  })

  it('keeps the account when the question is cancelled', async () => {
    const settings = mountSettings({ accounts: [account(1)] })
    await find(settings, 'google-disconnect-acc-1').trigger('click')
    await find(settings, 'google-disconnect-cancel').trigger('click')

    expect(settings.emitted('disconnect')).toBeUndefined()
    expect(find(settings, 'google-disconnect-dialog').exists()).toBe(false)
  })

  it('each account has its own default priority', () => {
    const settings = mountSettings({ accounts: [account(1), account(2)] })
    expect(settings.findAll('[data-testid="priority-field"]').map((field) => field.text())).toEqual(['acc-1', 'acc-2'])
  })
})
