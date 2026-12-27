import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { EdgeFunctionError } from '@shared/api/edge-functions'
import { formStubs } from './helpers/form-stubs'

const connectGoogle = vi.fn()
const isDemoMode = vi.fn(() => false)
const toast = { showToast: vi.fn(), showErrorToast: vi.fn() }

vi.mock('@features/integrations/google-calendar/composables/useGoogleCalendar', () => ({
  useGoogleCalendar: () => ({ connectGoogle }),
}))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => isDemoMode() }))
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({}) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => toast }))

const { useConnectGoogle } = await import('@features/integrations/google-calendar/composables/connect-google')
const { default: ConnectGoogleBlock } = await import('@features/integrations/google-calendar/components/ConnectGoogleBlock.vue')

beforeEach(() => {
  connectGoogle.mockReset().mockResolvedValue(undefined)
  isDemoMode.mockReturnValue(false)
  toast.showToast.mockReset()
  toast.showErrorToast.mockReset()
})

describe('useConnectGoogle', () => {
  it('starts the Google connection', async () => {
    const { connect, isConnecting } = useConnectGoogle()
    const running = connect()
    expect(isConnecting.value).toBe(true)

    await running
    expect(connectGoogle).toHaveBeenCalledTimes(1)
    expect(isConnecting.value).toBe(false)
  })

  it('says what went wrong', async () => {
    connectGoogle.mockRejectedValue(new EdgeFunctionError(403, 'origin_not_allowed'))
    await useConnectGoogle().connect()

    expect(toast.showErrorToast).toHaveBeenCalledWith({
      title: 'Google account not connected',
      description: 'This site is not allowed to connect Google accounts.',
    })
  })

  it('only explains itself in the demo', async () => {
    isDemoMode.mockReturnValue(true)
    await useConnectGoogle().connect()

    expect(connectGoogle).not.toHaveBeenCalled()
    expect(toast.showToast).toHaveBeenCalledTimes(1)
  })
})

describe('ConnectGoogleBlock', () => {
  it('connects from its button and is counted', async () => {
    const block = mount(ConnectGoogleBlock, { global: { stubs: formStubs } })
    const button = block.get('[data-testid="dashboard-connect-google"]')

    expect(button.attributes('data-track')).toBe('dashboard_connect_google')
    await button.trigger('click')
    expect(connectGoogle).toHaveBeenCalledTimes(1)
  })
})
