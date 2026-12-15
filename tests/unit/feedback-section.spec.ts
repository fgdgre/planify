import { afterEach, describe, expect, it, vi } from 'vitest'
import { feedbackSectionHash, isFeedbackSectionHash, scrollToFeedbackSection } from '@features/feedback/helpers/section'

describe('feedback section link', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('scrolls the feedback section into view when it is on the page', () => {
    document.body.innerHTML = '<div id="feedback"></div>'
    const scrollIntoView = vi.fn()
    document.getElementById('feedback')!.scrollIntoView = scrollIntoView

    expect(scrollToFeedbackSection()).toBe(true)
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('does nothing on a page without the section', () => {
    expect(scrollToFeedbackSection()).toBe(false)
  })

  it('recognises only its own address fragment', () => {
    expect(feedbackSectionHash).toBe('#feedback')
    expect(isFeedbackSectionHash('#feedback')).toBe(true)
    expect(isFeedbackSectionHash('#colors')).toBe(false)
    expect(isFeedbackSectionHash('')).toBe(false)
  })
})
