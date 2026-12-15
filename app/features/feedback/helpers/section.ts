import { FEEDBACK_SECTION_ID } from '../constants/feedback'

export const feedbackSectionHash = `#${FEEDBACK_SECTION_ID}`

export const isFeedbackSectionHash = (hash: string): boolean => hash === feedbackSectionHash

export const scrollToFeedbackSection = (): boolean => {
  const section = document.getElementById(FEEDBACK_SECTION_ID)
  if (!section) return false

  section.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return true
}
