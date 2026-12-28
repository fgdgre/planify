import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { formStubs } from './helpers/form-stubs'

const auth = vi.hoisted(() => ({ getUserIdentities: vi.fn(), unlinkIdentity: vi.fn(), signOut: vi.fn() }))
const store = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => store.current }))

import SignInWays from '@features/auth/components/SignInWays.vue'

const way = (provider: string, email: string) => ({ identity_id: `${provider}-1`, provider, identity_data: { email } })
const PASSWORD = way('email', 'new@example.com')
const OLD_GOOGLE = way('google', 'old@work.example')

const SupaModal = { emits: ['close'], template: '<div data-testid="dialog"><slot /><slot name="actions" /></div>' }
const show = async (...identities: unknown[]) => {
  auth.getUserIdentities.mockResolvedValue({ data: { identities }, error: null })
  const page = mount(SignInWays, { global: { stubs: { ...formStubs, SupaModal } } })
  await flushPromises()
  return page
}
type Page = Awaited<ReturnType<typeof show>>
const removeButtons = (page: Page) => page.findAll('[data-testid="sign-in-remove"]')
const remove = async (page: Page) => {
  await removeButtons(page)[0]!.trigger('click')
  await page.get('[data-testid="sign-in-remove-confirm"]').trigger('click')
  await flushPromises()
}

describe('ways to sign in', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    store.current = reactive({ user: { email: 'new@example.com' } })
    auth.unlinkIdentity.mockResolvedValue({ data: {}, error: null })
    auth.signOut.mockResolvedValue({ error: null })
  })

  it('lists them with their address', async () => {
    const page = await show(PASSWORD, OLD_GOOGLE)

    expect(page.findAll('li').map((row) => row.text())).toEqual([
      expect.stringMatching(/Email and password.*new@example\.com/s),
      expect.stringMatching(/Google.*old@work\.example/s),
    ])
    expect(removeButtons(page)).toHaveLength(1)
  })

  it('asks first, then removes the old Google account and signs out the other devices', async () => {
    const page = await show(PASSWORD, OLD_GOOGLE)
    await removeButtons(page)[0]!.trigger('click')
    expect(auth.unlinkIdentity).not.toHaveBeenCalled()
    expect(page.get('[data-testid="dialog"]').text()).toContain('Forgot password')

    auth.getUserIdentities.mockResolvedValue({ data: { identities: [PASSWORD] }, error: null })
    await page.get('[data-testid="sign-in-remove-confirm"]').trigger('click')
    await flushPromises()

    expect(auth.unlinkIdentity).toHaveBeenCalledWith(OLD_GOOGLE)
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
    expect(page.text()).not.toContain('old@work.example')
    expect(page.find('[data-testid="dialog"]').exists()).toBe(false)
  })

  it('does not offer it for a Google account with the address of the account, because it would come back', async () => {
    const page = await show(PASSWORD, way('google', 'New@Example.com'))

    expect(removeButtons(page)).toHaveLength(0)
    expect(page.text()).toContain('Change the email first')
  })

  it('never offers to remove the only way to sign in', async () => {
    expect(removeButtons(await show(OLD_GOOGLE))).toHaveLength(0)
  })

  it('offers it right after the email has changed', async () => {
    const user = reactive({ user: { email: 'old@work.example' } })
    store.current = user
    const page = await show(way('email', 'old@work.example'), OLD_GOOGLE)
    expect(removeButtons(page)).toHaveLength(0)

    auth.getUserIdentities.mockResolvedValue({ data: { identities: [PASSWORD, OLD_GOOGLE] }, error: null })
    user.user = { email: 'new@example.com' }
    await flushPromises()
    expect(removeButtons(page)).toHaveLength(1)
    expect(page.text()).toContain('new@example.com')
  })

  it('says what went wrong and signs nobody out', async () => {
    auth.unlinkIdentity.mockResolvedValue({ data: null, error: { code: 'manual_linking_disabled' } })
    const page = await show(PASSWORD, OLD_GOOGLE)
    await remove(page)

    expect(page.text()).toContain('not switched on yet')
    expect(page.text()).toContain('old@work.example')
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('says when the other devices could not be signed out', async () => {
    auth.signOut.mockResolvedValue({ error: { message: 'x' } })
    const page = await show(PASSWORD, OLD_GOOGLE)
    await remove(page)

    expect(page.text()).toContain('could not be signed out')
  })
})
