import { beforeEach, describe, expect, it, vi } from 'vitest'

const oauth = { getAuthorizationDetails: vi.fn(), approveAuthorization: vi.fn(), denyAuthorization: vi.fn() }
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth: { oauth } }) }))

const { useAssistantConsent } = await import('@features/integrations/assistants/composables/assistant-consent')

const details = (over: Record<string, unknown> = {}) => ({
  data: {
    authorization_id: 'auth-1',
    redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
    client: { id: 'client-1', name: 'Claude', uri: '', logo_uri: '' },
    user: { id: 'user-1', email: 'me@work.test' },
    scope: 'email',
    ...over,
  },
  error: null,
})
const redirectTo = (url: string) => ({ data: { redirect_url: url }, error: null })
const failure = { data: null, error: { message: 'authorization not found' } }

const leave = vi.fn()
const consentFor = (id: unknown = 'auth-1') => useAssistantConsent(id, leave)

beforeEach(() => {
  leave.mockReset()
  Object.values(oauth).forEach((method) => method.mockReset())
  oauth.getAuthorizationDetails.mockResolvedValue(details())
})

describe('assistant consent', () => {
  it('shows who asks, for which account and where the person goes next', async () => {
    const consent = consentFor()
    await consent.load()

    expect(consent.request.value).toEqual({ assistant: 'Claude', email: 'me@work.test', returnsTo: 'claude.ai', isKnownAddress: true })
    expect(consent.error.value).toBeNull()
  })

  it.each([
    ['https://claude.ai.evil.test/cb', 'claude.ai.evil.test', false],
    ['https://evil.test/claude.ai', 'evil.test', false],
    ['https://chatgpt.com/connector/oauth/x', 'chatgpt.com', true],
    ['http://localhost:33418/callback', 'an app on this computer', true],
    ['http://127.0.0.1:1234/callback', 'an app on this computer', true],
  ])('judges the return address %s', async (redirect_uri, returnsTo, isKnownAddress) => {
    oauth.getAuthorizationDetails.mockResolvedValue(details({ redirect_uri }))
    const consent = consentFor()
    await consent.load()

    expect(consent.request.value).toMatchObject({ returnsTo, isKnownAddress })
  })

  it('shortens a very long name and names an unnamed assistant', async () => {
    oauth.getAuthorizationDetails.mockResolvedValue(details({ client: { name: 'a'.repeat(200) } }))
    const long = consentFor()
    await long.load()
    expect(long.request.value?.assistant).toHaveLength(60)

    oauth.getAuthorizationDetails.mockResolvedValue(details({ client: { name: '  ' } }))
    const unnamed = consentFor()
    await unnamed.load()
    expect(unnamed.request.value?.assistant).toBe('An unnamed app')
  })

  it('goes straight back when access was allowed before', async () => {
    oauth.getAuthorizationDetails.mockResolvedValue(redirectTo('https://claude.ai/cb?code=1'))
    const consent = consentFor()
    await consent.load()

    expect(leave).toHaveBeenCalledWith('https://claude.ai/cb?code=1')
    expect(consent.request.value).toBeNull()
  })

  it('sends the answer once and goes back to the assistant', async () => {
    oauth.approveAuthorization.mockResolvedValue(redirectTo('https://claude.ai/cb?code=1'))
    const consent = consentFor()
    await consent.load()
    await Promise.all([consent.allow(), consent.allow()])

    expect(oauth.approveAuthorization).toHaveBeenCalledTimes(1)
    expect(oauth.approveAuthorization).toHaveBeenCalledWith('auth-1', { skipBrowserRedirect: true })
    expect(leave).toHaveBeenCalledWith('https://claude.ai/cb?code=1')
    expect(consent.isBusy.value).toBe(true)
  })

  it('refuses', async () => {
    oauth.denyAuthorization.mockResolvedValue(redirectTo('https://claude.ai/cb?error=access_denied'))
    const consent = consentFor()
    await consent.load()
    await consent.deny()

    expect(oauth.approveAuthorization).not.toHaveBeenCalled()
    expect(leave).toHaveBeenCalledWith('https://claude.ai/cb?error=access_denied')
  })

  it.each(['javascript:alert(1)', 'data:text/html,x', 'http://evil.test/cb', 'not a url'])('never opens %s', async (url) => {
    oauth.approveAuthorization.mockResolvedValue(redirectTo(url))
    const consent = consentFor()
    await consent.load()
    await consent.allow()

    expect(leave).not.toHaveBeenCalled()
    expect(consent.error.value).toBeTruthy()
  })

  it.each([undefined, '', ['a', 'b']])('explains a link without a request (%s)', async (id) => {
    const consent = useAssistantConsent(id, leave)
    await consent.load()

    expect(oauth.getAuthorizationDetails).not.toHaveBeenCalled()
    expect(consent.error.value).toContain('Start again from your assistant')
  })

  it('explains an old request without the technical message', async () => {
    oauth.getAuthorizationDetails.mockResolvedValue(failure)
    const consent = consentFor()
    await consent.load()

    expect(consent.error.value).toContain('Start again from your assistant')
    expect(consent.error.value).not.toContain('not found')
    expect(consent.isLoading.value).toBe(false)
  })

  it('lets the person try again when the answer was not saved', async () => {
    oauth.approveAuthorization.mockRejectedValue(new Error('offline'))
    const consent = consentFor()
    await consent.load()
    await consent.allow()

    expect(consent.error.value).toBeTruthy()
    expect(consent.isBusy.value).toBe(false)
    expect(consent.request.value).not.toBeNull()
  })
})
