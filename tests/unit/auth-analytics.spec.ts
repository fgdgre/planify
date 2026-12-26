import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

const auth = {
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
}

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showSuccessToast: vi.fn(), showErrorToast: vi.fn() }) }))

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('navigateTo', vi.fn())
const route = { query: {} as Record<string, unknown> }
vi.stubGlobal('useRoute', () => route)
vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))

const { __resetAnalyticsForTests, startAnalytics } = await import('@shared/lib/analytics/client')
const { __resetVisitForTests, startVisit } = await import('@shared/lib/analytics/attribution')
const { takeReturnPath } = await import('@shared/lib/return-path')
const { useSignup } = await import('@features/auth/composables/signup')
const { useLogin } = await import('@features/auth/composables/login')
const { useLogout } = await import('@features/auth/composables/logout')
const { useGoogleAuth } = await import('@features/auth/composables/google-auth')

const transport = { track: vi.fn(), identify: vi.fn(), reset: vi.fn(), flush: vi.fn() }
const events = () => transport.track.mock.calls.map(([event, props]) => [event, props])

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(auth).forEach((method) => method.mockReset())
  transport.track.mockClear()
  __resetAnalyticsForTests()
  __resetVisitForTests()
  startAnalytics({ transport, context: () => ({}) })
})

describe('sign-up', () => {
  const fill = (signup: ReturnType<typeof useSignup>) => {
    signup.formData.value = { firstName: 'Jane', lastName: '', email: 'jane@example.com', password: 'correct horse 1' }
  }

  it('saves where the visitor came from with the new account', async () => {
    startVisit({ search: '?utm_source=instagram&utm_content=video_a', referrer: '', hostname: 'planify.app', pathname: '/' })
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const signup = useSignup()
    fill(signup)

    await signup.signup()

    expect(auth.signUp.mock.calls[0][0].options.data).toEqual({
      first_name: 'Jane',
      last_name: null,
      attribution: { source: 'campaign', utm_source: 'instagram', utm_content: 'video_a', landing_page: '/' },
    })
  })

  it('reports the submit and the success, and whether the email still has to be confirmed', async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const signup = useSignup()
    fill(signup)

    await signup.signup()

    expect(events()).toEqual([
      ['form_submit', { name: 'signup', auth_method: 'password' }],
      ['signup_success', { auth_method: 'password', is_confirmation_required: true }],
    ])
  })

  it('reports no success when the server refuses the sign-up', async () => {
    auth.signUp.mockResolvedValue({ data: {}, error: { message: 'User already registered' } })
    const signup = useSignup()
    fill(signup)

    await signup.signup()

    expect(events()).toEqual([['form_submit', { name: 'signup', auth_method: 'password' }]])
  })

  it('reports nothing when the form does not pass validation', async () => {
    const signup = useSignup()

    await signup.signup()

    expect(events()).toEqual([])
    expect(auth.signUp).not.toHaveBeenCalled()
  })
})

describe('login', () => {
  it('reports the submit and the success', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null })
    const login = useLogin()
    login.formData.value = { email: 'jane@example.com', password: 'correct horse 1' }

    await login.login()

    expect(events()).toEqual([
      ['form_submit', { name: 'login', auth_method: 'password' }],
      ['login_success', { auth_method: 'password' }],
    ])
  })

  it('reports no success for wrong credentials', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } })
    const login = useLogin()
    login.formData.value = { email: 'jane@example.com', password: 'nope' }

    await login.login()

    expect(events()).toEqual([['form_submit', { name: 'login', auth_method: 'password' }]])
  })
})

describe('Google sign-in and logout', () => {
  it('reports the start of a Google sign-in before the browser leaves the page', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: null })

    await useGoogleAuth().signInWithGoogle()

    expect(events()).toEqual([['form_submit', { name: 'google_sign_in', auth_method: 'google' }]])
  })

  it('keeps the page that asked for a sign-in, because Google always returns to the dashboard', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: null })
    route.query = { redirectTo: '/oauth/consent?authorization_id=abc' }

    await useGoogleAuth().signInWithGoogle()
    expect(takeReturnPath()).toBe('/oauth/consent?authorization_id=abc')

    route.query = {}
    await useGoogleAuth().signInWithGoogle()
    expect(takeReturnPath()).toBeNull()
  })

  it('reports a logout', async () => {
    auth.signOut.mockResolvedValue({ error: null })

    await useLogout().logout()

    expect(events()).toEqual([['logout', {}]])
  })
})
