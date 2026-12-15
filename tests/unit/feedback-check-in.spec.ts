import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const state = vi.hoisted(() => ({
  demo: false,
  due: { data: true as boolean | null, error: null as { message: string } | null },
}))
const rpc = vi.hoisted(() => vi.fn())
const send = vi.hoisted(() => vi.fn())
const track = vi.hoisted(() => vi.fn())

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ rpc }) }))
vi.mock('@shared/api/demo', () => ({ isDemoMode: () => state.demo }))
vi.mock('@features/feedback/composables/feedback', () => ({ useFeedback: () => ({ send }) }))
vi.mock('@shared/lib/analytics', () => ({ track, trackClick: () => ({}), trackSection: () => ({}) }))

import FeedbackCheckIn from '@features/feedback/components/FeedbackCheckIn.vue'
import { FEEDBACK_ERRORS, FEEDBACK_MESSAGE_MAX } from '@features/feedback/constants/feedback'

const mountCard = async () => {
  const card = mount(FeedbackCheckIn, { global: { stubs: formStubs } })
  await flushPromises()
  return card
}
type Card = Awaited<ReturnType<typeof mountCard>>

const shown = (card: Card) => card.find('[data-testid="feedback-check-in"]').exists()
const pick = (card: Card, rating: number) => card.find(`[data-testid="feedback-check-in-answer-${rating}"]`).trigger('click')
const click = async (card: Card, testId: string) => {
  await card.find(`[data-testid="${testId}"]`).trigger('click')
  await flushPromises()
}

describe('FeedbackCheckIn', () => {
  beforeEach(() => {
    state.demo = false
    state.due = { data: true, error: null }
    rpc.mockReset().mockImplementation(async () => state.due)
    send.mockReset().mockResolvedValue({ ok: true })
    track.mockReset()
  })

  it('asks the question when a check-in is due', async () => {
    const card = await mountCard()

    expect(rpc).toHaveBeenCalledWith('feedback_check_in_due')
    expect(shown(card)).toBe(true)
    expect(card.text()).toContain('How is Planify working for you?')
    expect(track).toHaveBeenCalledWith('section_view', { section: 'feedback_check_in' })
  })

  it('stays hidden when no check-in is due', async () => {
    state.due = { data: false, error: null }

    expect(shown(await mountCard())).toBe(false)
    expect(track).not.toHaveBeenCalled()
  })

  it('stays hidden when the check cannot be made', async () => {
    state.due = { data: null, error: { message: 'network' } }

    expect(shown(await mountCard())).toBe(false)
  })

  it('is never shown in the demo and does not ask the database there', async () => {
    state.demo = true

    expect(shown(await mountCard())).toBe(false)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('sends the answer together with what the user wrote, then says thanks', async () => {
    const card = await mountCard()

    await pick(card, 2)
    await card.find('textarea').setValue('Search is hard to find.')
    await click(card, 'feedback-check-in-send')

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith({ source: 'check_in', kind: 'check_in', rating: 2, message: 'Search is hard to find.' })
    expect(card.find('[data-testid="feedback-check-in-thanks"]').exists()).toBe(true)
    expect(card.find('textarea').exists()).toBe(false)
  })

  it('sends the answer alone when nothing was written', async () => {
    const card = await mountCard()

    await pick(card, 3)
    await click(card, 'feedback-check-in-send')

    expect(send).toHaveBeenCalledWith({ source: 'check_in', kind: 'check_in', rating: 3, message: '' })
  })

  it('records a dismissal and hides when closed before answering', async () => {
    const card = await mountCard()

    await click(card, 'feedback-check-in-dismiss')

    expect(send).toHaveBeenCalledWith({ source: 'check_in', kind: 'check_in_dismissed' })
    expect(shown(card)).toBe(false)
  })

  it('keeps the picked answer when closed after answering', async () => {
    const card = await mountCard()

    await pick(card, 1)
    await click(card, 'feedback-check-in-dismiss')

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith({ source: 'check_in', kind: 'check_in', rating: 1, message: '' })
    expect(shown(card)).toBe(false)
  })

  it('keeps the picked answer when the user leaves the page without sending', async () => {
    const card = await mountCard()

    await pick(card, 3)
    card.unmount()

    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith({ source: 'check_in', kind: 'check_in', rating: 3, message: '' })
  })

  it('sends nothing when the user leaves without answering or after sending', async () => {
    const untouched = await mountCard()
    untouched.unmount()

    const answered = await mountCard()
    await pick(answered, 3)
    await click(answered, 'feedback-check-in-send')
    answered.unmount()

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('refuses a note over the limit', async () => {
    const card = await mountCard()

    await pick(card, 2)
    await card.find('textarea').setValue('a'.repeat(FEEDBACK_MESSAGE_MAX + 1))
    await click(card, 'feedback-check-in-send')

    expect(send).not.toHaveBeenCalled()
    expect(card.find('[data-testid="field-error"]').text()).toBe(FEEDBACK_ERRORS.tooLong)
  })

  it('keeps the note and shows the reason when sending fails', async () => {
    send.mockResolvedValue({ ok: false, error: FEEDBACK_ERRORS.failed })
    const card = await mountCard()

    await pick(card, 2)
    await card.find('textarea').setValue('Search is hard to find.')
    await click(card, 'feedback-check-in-send')

    expect(card.find('[role="alert"]').text()).toBe(FEEDBACK_ERRORS.failed)
    expect(card.find('textarea').element.value).toBe('Search is hard to find.')
  })
})
