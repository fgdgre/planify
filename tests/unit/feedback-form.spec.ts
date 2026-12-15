import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

const send = vi.hoisted(() => vi.fn())
vi.mock('@features/feedback/composables/feedback', () => ({ useFeedback: () => ({ send }) }))
vi.mock('@shared/lib/analytics', () => ({ trackClick: () => ({}) }))

import FeedbackForm from '@features/feedback/components/FeedbackForm.vue'
import { FEEDBACK_ERRORS, FEEDBACK_MESSAGE_MAX } from '@features/feedback/constants/feedback'

const mountForm = () => mount(FeedbackForm, { global: { stubs: formStubs }, attachTo: document.body })
type Form = ReturnType<typeof mountForm>

const write = (form: Form, text: string) => form.find('textarea').setValue(text)
const submit = async (form: Form) => {
  await form.find('[data-testid="feedback-send"]').trigger('click')
  await flushPromises()
}

describe('FeedbackForm', () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ ok: true })
    document.body.innerHTML = ''
  })

  it('sends the chosen kind, the text and the reply permission', async () => {
    const form = mountForm()

    await form.find('[data-option="problem"]').trigger('click')
    await write(form, 'The week view jumps.')
    await form.find('input[type="checkbox"]').setValue(true)
    await submit(form)

    expect(send).toHaveBeenCalledWith({ source: 'settings', kind: 'problem', message: 'The week view jumps.', mayContact: true })
  })

  it('starts as an idea that may not be replied to', async () => {
    const form = mountForm()

    await write(form, 'Dark theme please')
    await submit(form)

    expect(send).toHaveBeenCalledWith({ source: 'settings', kind: 'idea', message: 'Dark theme please', mayContact: false })
  })

  it('asks for a few words instead of sending an empty message', async () => {
    const form = mountForm()

    await write(form, '   ')
    await submit(form)

    expect(send).not.toHaveBeenCalled()
    expect(form.find('[data-testid="field-error"]').text()).toBe(FEEDBACK_ERRORS.empty)
  })

  it('refuses a message over the limit and clears the error once it is fixed', async () => {
    const form = mountForm()

    await write(form, 'a'.repeat(FEEDBACK_MESSAGE_MAX + 1))
    await submit(form)

    expect(send).not.toHaveBeenCalled()
    expect(form.find('[data-testid="field-error"]').text()).toBe(FEEDBACK_ERRORS.tooLong)

    await write(form, 'Shorter now')

    expect(form.find('[data-testid="field-error"]').exists()).toBe(false)
  })

  it('thanks the user after sending and offers to write another message', async () => {
    const form = mountForm()

    await write(form, 'Dark theme please')
    await submit(form)

    expect(form.find('[data-testid="feedback-thanks"]').exists()).toBe(true)
    expect(form.find('textarea').exists()).toBe(false)

    await form.find('[data-testid="feedback-again"]').trigger('click')

    expect(form.find('textarea').element.value).toBe('')
    expect(form.find('[data-testid="feedback-thanks"]').exists()).toBe(false)
  })

  it('keeps the text and shows the reason when sending fails', async () => {
    send.mockResolvedValue({ ok: false, error: FEEDBACK_ERRORS.dailyLimit })
    const form = mountForm()

    await write(form, 'Dark theme please')
    await submit(form)

    expect(form.find('[role="alert"]').text()).toBe(FEEDBACK_ERRORS.dailyLimit)
    expect(form.find('textarea').element.value).toBe('Dark theme please')
    expect(form.find('[data-testid="feedback-thanks"]').exists()).toBe(false)
  })

  it('does not send twice while the first message is on its way', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    send.mockReturnValue(new Promise((resolve) => { finish = resolve }))
    const form = mountForm()

    await write(form, 'Dark theme please')
    await form.find('[data-testid="feedback-send"]').trigger('click')
    await form.find('[data-testid="feedback-send"]').trigger('click')
    finish({ ok: true })
    await flushPromises()

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('names the message field', () => {
    const form = mountForm()

    expect(form.find('label[for="stub-textarea"]').text()).toBe('Your message')
  })

  it('moves focus to the thanks after sending and back to the field for another message', async () => {
    const form = mountForm()

    await write(form, 'Dark theme please')
    await submit(form)
    expect(document.activeElement).toBe(form.find('[data-testid="feedback-thanks"]').element)

    await form.find('[data-testid="feedback-again"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(form.find('textarea').element)
  })

  it('does not take focus when the page opens', () => {
    mountForm()

    expect(document.activeElement).toBe(document.body)
  })
})
