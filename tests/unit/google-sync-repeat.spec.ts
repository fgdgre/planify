import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { computed, ref } from 'vue'

const callEdgeFunction = vi.fn()

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({}) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn() }) }))
vi.mock('@shared/api/edge-functions', () => ({ callEdgeFunction }))
vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('defineStore', defineStore)

const { useGoogleCalendarStore } = await import('@entities/google-account')
const { useGoogleCalendar } = await import('@features/integrations/google-calendar/composables/useGoogleCalendar')

const SYNCED_AT = new Date('2026-12-22T09:00:00.000Z').getTime()
const MINUTE = 60 * 1000

describe('syncing again after a call that had nothing to do', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(SYNCED_AT + MINUTE)
    setActivePinia(createPinia())
    callEdgeFunction.mockReset().mockResolvedValue({ ok: true })

    const store = useGoogleCalendarStore()
    store.setAccounts([{ id: 'acc-1' } as never])
    store.markCalendarsListed('acc-1')
    store.markSynced('acc-1', SYNCED_AT)

    return () => vi.useRealTimers()
  })

  it('skips a fresh account and syncs it once it is old', async () => {
    const { syncAllAccounts } = useGoogleCalendar()

    expect(await syncAllAccounts()).toBe(false)
    expect(callEdgeFunction).not.toHaveBeenCalled()

    vi.setSystemTime(SYNCED_AT + 6 * MINUTE)
    expect(await syncAllAccounts()).toBe(true)
    expect(callEdgeFunction).toHaveBeenCalledTimes(1)
  })
})
