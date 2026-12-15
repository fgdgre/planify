import { z } from 'zod'
import { FEEDBACK_ERRORS, FEEDBACK_MESSAGE_MAX } from '../constants/feedback'

export const feedbackNoteSchema = z.string().trim().max(FEEDBACK_MESSAGE_MAX, FEEDBACK_ERRORS.tooLong)

export const feedbackMessageSchema = feedbackNoteSchema.min(1, FEEDBACK_ERRORS.empty)

export const firstIssueOf = (result: { success: boolean; error?: { issues: { message: string }[] } }): string =>
  result.success ? '' : result.error?.issues[0]?.message ?? ''
