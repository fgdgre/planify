import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'

const syncAllAccounts = vi.fn()
const isDemoMode = vi.fn(() => false)

vi.mock('@features/integrations/google-calendar/composables/useGoogleCalendar', () => ({
  useGoogleCalendar: () => ({ syncAllAccounts }),
}))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => isDemoMode() }))

const { useSyncOnReturn } = await import('@features/integrations/google-calendar/composables/sync-on-return')

const mountPage = () => mount(defineComponent({ setup: () => (useSyncOnReturn(), () => h('div')) }))

const changeVisibility = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

let page: ReturnType<typeof mountPage> | null = null

beforeEach(() => {
  syncAllAccounts.mockReset()
  isDemoMode.mockReturnValue(false)
})

afterEach(() => {
  page?.unmount()
  page = null
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('useSyncOnReturn', () => {
  it('syncs without force when the tab becomes visible again', () => {
    page = mountPage()
    changeVisibility('visible')

    expect(syncAllAccounts).toHaveBeenCalledTimes(1)
    expect(syncAllAccounts).toHaveBeenCalledWith()
  })

  it('does nothing when the page opens or the tab is hidden', () => {
    page = mountPage()
    changeVisibility('hidden')

    expect(syncAllAccounts).not.toHaveBeenCalled()
  })

  it('stops after the page is left', () => {
    mountPage().unmount()
    changeVisibility('visible')

    expect(syncAllAccounts).not.toHaveBeenCalled()
  })

  it('is off in the demo', () => {
    isDemoMode.mockReturnValue(true)
    page = mountPage()
    changeVisibility('visible')

    expect(syncAllAccounts).not.toHaveBeenCalled()
  })
})
