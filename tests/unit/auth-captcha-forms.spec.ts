import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = { signInWithPassword: vi.fn(), signUp: vi.fn(), resetPasswordForEmail: vi.fn() }
const captcha = { isOn: true, getToken: vi.fn(), renew: vi.fn(), mount: vi.fn(), unmount: vi.fn() }
const showSuccessToast = vi.fn()
const navigateTo = vi.fn()

await vi.hoisted(async () => {
  const { ref } = await import('vue')
  Object.assign(globalThis, { ref, useRoute: () => ({ query: {} }) })
})
vi.stubGlobal('navigateTo', navigateTo)

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ auth }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showSuccessToast, showErrorToast: vi.fn() }) }))
vi.mock('@shared/lib/analytics', () => ({ track: vi.fn(), currentAttribution: () => null }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ setUser: vi.fn() }) }))
vi.mock('@features/auth/composables/captcha', () => ({ useCaptcha: () => captcha }))

const { useLogin } = await import('@features/auth/composables/login')
const { useSignup } = await import('@features/auth/composables/signup')
const { useForgotPassword } = await import('@features/auth/composables/forgot-password')

const REFUSED = { data: {}, error: { code: 'captcha_failed', status: 400, message: 'captcha protection: request disallowed (no captcha_token found)' } }

const submitLogin = async () => {
  const form = useLogin()
  form.formData.value = { email: 'a@b.test', password: 'secret-1' }
  await form.login()
  return form
}
const submitSignup = async () => {
  const form = useSignup()
  form.formData.value = { firstName: 'Ann', lastName: '', email: 'a@b.test', password: 'secret-1' }
  await form.signup()
  return form
}
const submitReset = async () => {
  const form = useForgotPassword()
  form.formData.value = { email: 'a@b.test' }
  await form.changePassword()
  return form
}

beforeEach(() => {
  vi.clearAllMocks()
  captcha.getToken.mockResolvedValue('proof')
  auth.signInWithPassword.mockResolvedValue({ data: { user: { id: 'u' } }, error: null })
  auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
  auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
})

describe('forms with a captcha', () => {
  it('send the proof', async () => {
    await submitLogin()
    await submitSignup()
    await submitReset()

    expect(auth.signInWithPassword.mock.calls[0]![0].options.captchaToken).toBe('proof')
    expect(auth.signUp.mock.calls[0]![0].options).toMatchObject({ captchaToken: 'proof', data: { first_name: 'Ann' } })
    expect(auth.resetPasswordForEmail.mock.calls[0]![1].captchaToken).toBe('proof')
  })

  it.each([
    ['login', submitLogin, auth.signInWithPassword],
    ['sign-up', submitSignup, auth.signUp],
    ['password reset', submitReset, auth.resetPasswordForEmail],
  ])('%s explains a refused check and gets a new proof', async (_, submit, call) => {
    call.mockResolvedValue(REFUSED)
    const form = await submit()

    expect(form.formErrorMessage.value).toContain('security check')
    expect(form.formErrorMessage.value).not.toContain('captcha_token')
    expect(captcha.renew).toHaveBeenCalledOnce()
    expect(form.loading.value).toBe(false)
    expect(showSuccessToast).not.toHaveBeenCalled()
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('do not ask for a proof while fields are wrong', async () => {
    await useLogin().login()
    await useForgotPassword().changePassword()

    expect(captcha.getToken).not.toHaveBeenCalled()
  })
})
