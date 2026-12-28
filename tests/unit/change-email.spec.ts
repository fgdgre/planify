import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const updateUser = vi.fn()
const getUser = vi.fn()
const store = vi.hoisted(() => ({ user: null as { email?: string; new_email?: string } | null, setUser: vi.fn() }))
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth: { updateUser, getUser } }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => store }))
vi.stubGlobal('ref', ref)

import { useChangeEmail } from '@features/auth/composables/change-email'

const failing = (code: string) => updateUser.mockResolvedValue({ data: { user: null }, error: { code, message: 'raw message from the server' } })

describe('changing the email of the account', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.user = { email: 'old@example.com' }
    store.setUser.mockImplementation((user) => { store.user = user })
    updateUser.mockResolvedValue({ data: { user: { email: 'old@example.com', new_email: 'new@example.com' } }, error: null })
  })

  it('asks the server and waits for both mailboxes', async () => {
    const change = useChangeEmail()
    await change.save('  New@Example.com ')

    expect(updateUser).toHaveBeenCalledWith({ email: 'new@example.com' }, { emailRedirectTo: `${window.location.origin}/confirm` })
    expect(store.setUser).toHaveBeenCalledWith({ email: 'old@example.com', new_email: 'new@example.com' })
    expect(change.waitingFor.value).toBe('new@example.com')
    expect(change.error.value).toBe('')
  })

  it('checks the address before it asks', async () => {
    const change = useChangeEmail()

    await change.save('')
    expect(change.error.value).toBe('Email is required.')
    await change.save('not an email')
    expect(change.error.value).toMatch(/valid format/i)
    await change.save('OLD@example.com')
    expect(change.error.value).toBe('This is already your email.')
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('explains what went wrong in our own words', async () => {
    const change = useChangeEmail()
    const expected = {
      email_exists: 'This address cannot be used. Try another one.',
      email_address_invalid: 'This address cannot be used. Try another one.',
      email_address_not_authorized: 'Planify cannot send emails to this address yet.',
      over_email_send_rate_limit: 'Too many emails were sent. Try again in an hour.',
      something_new: 'Could not change the email. Please try again.',
    }

    for (const [code, message] of Object.entries(expected)) {
      failing(code)
      await change.save('new@example.com')
      expect(change.error.value, code).toBe(message)
      expect(change.waitingFor.value).toBe('')
    }
  })

  it('knows about a change that was started earlier, also in another browser', async () => {
    getUser.mockResolvedValue({ data: { user: { email: 'old@example.com', new_email: 'new@example.com' } }, error: null })
    const change = useChangeEmail()
    await change.load()

    expect(change.waitingFor.value).toBe('new@example.com')
  })
})
