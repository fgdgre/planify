import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  user: { id: 'user-1' } as { id: string } | null,
  demo: false,
  insertError: null as { message: string } | null,
}))
const insert = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())
const track = vi.hoisted(() => vi.fn())

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => state }))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => state.demo }))
vi.mock('@shared/lib/analytics', () => ({ track }))

import { useFeedback } from '@features/feedback/composables/feedback'
import { FEEDBACK_ERRORS } from '@features/feedback/constants/feedback'

describe('useFeedback', () => {
  beforeEach(() => {
    state.user = { id: 'user-1' }
    state.demo = false
    state.insertError = null
    insert.mockReset().mockImplementation(async () => ({ error: state.insertError }))
    from.mockReset().mockReturnValue({ insert })
    track.mockReset()
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { appRelease: 'release-1' } }))
    window.history.replaceState({}, '', '/app/settings?tab=1#feedback')
  })

  it('stores a message with the account, the page and the app release', async () => {
    const result = await useFeedback().send({ source: 'settings', kind: 'problem', message: '  The week view jumps.  ', mayContact: true })

    expect(result).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('feedback')
    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert.mock.calls[0]![0]).toEqual({
      user_id: 'user-1',
      source: 'settings',
      kind: 'problem',
      message: 'The week view jumps.',
      rating: null,
      may_contact: true,
      page: '/app/settings',
      context: {
        release: 'release-1',
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        language: navigator.language,
      },
    })
  })

  it('stores a check-in answer with its rating and an empty message when none was written', async () => {
    await useFeedback().send({ source: 'check_in', kind: 'check_in', rating: 3 })

    expect(insert.mock.calls[0]![0]).toMatchObject({ source: 'check_in', kind: 'check_in', rating: 3, message: '', may_contact: false })
  })

  it('stores the page it is given instead of the current one', async () => {
    await useFeedback().send({ source: 'check_in', kind: 'check_in', rating: 3, page: '/app' })

    expect(insert.mock.calls[0]![0]).toMatchObject({ page: '/app' })
  })

  it('stores a dismissed check-in without a rating', async () => {
    await useFeedback().send({ source: 'check_in', kind: 'check_in_dismissed' })

    expect(insert.mock.calls[0]![0]).toMatchObject({ source: 'check_in', kind: 'check_in_dismissed', rating: null, message: '' })
  })

  it('reports what kind of feedback was sent, without its text', async () => {
    await useFeedback().send({ source: 'settings', kind: 'idea', message: 'Dark theme please', mayContact: false })

    expect(track).toHaveBeenCalledWith('feedback_sent', { name: 'idea' })
  })

  it('explains the daily limit in plain words', async () => {
    state.insertError = { message: 'feedback_daily_limit' }

    const result = await useFeedback().send({ source: 'settings', kind: 'idea', message: 'One more', mayContact: false })

    expect(result).toEqual({ ok: false, error: FEEDBACK_ERRORS.dailyLimit })
    expect(track).not.toHaveBeenCalled()
  })

  it('hides the technical reason of any other failure', async () => {
    state.insertError = { message: 'new row violates row-level security policy for table "feedback"' }

    const result = await useFeedback().send({ source: 'settings', kind: 'idea', message: 'Hello', mayContact: false })

    expect(result).toEqual({ ok: false, error: FEEDBACK_ERRORS.failed })
  })

  it('does not send anything when nobody is signed in', async () => {
    state.user = null

    const result = await useFeedback().send({ source: 'settings', kind: 'idea', message: 'Hello', mayContact: false })

    expect(result).toEqual({ ok: false, error: FEEDBACK_ERRORS.signedOut })
    expect(from).not.toHaveBeenCalled()
  })

  it('accepts the message in the demo but stores nothing', async () => {
    state.demo = true

    const result = await useFeedback().send({ source: 'settings', kind: 'idea', message: 'Hello', mayContact: false })

    expect(result).toEqual({ ok: true })
    expect(from).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })
})
