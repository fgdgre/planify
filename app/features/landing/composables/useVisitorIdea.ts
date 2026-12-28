import { ref, watch } from 'vue'
import { VISITOR_IDEAS_LIMIT_CODE, addVisitorIdea } from '@shared/api/supabase'
import { track } from '@shared/lib/analytics'

const MAX_LENGTH = 2000

export const useVisitorIdea = () => {
  const message = ref('')
  const fieldError = ref('')
  const sendError = ref('')
  const sending = ref(false)
  const sent = ref(false)

  watch(message, () => {
    fieldError.value = ''
    sendError.value = ''
  })

  const send = async () => {
    if (sending.value) return

    const text = message.value.trim()
    if (!text) fieldError.value = 'Write a few words first.'
    else if (text.length > MAX_LENGTH) fieldError.value = `Keep it under ${MAX_LENGTH.toLocaleString('en-US')} characters.`
    if (fieldError.value) return

    sending.value = true
    sendError.value = ''
    const { error } = await addVisitorIdea(text)
    sending.value = false

    if (error) {
      sendError.value = error.includes(VISITOR_IDEAS_LIMIT_CODE)
        ? 'Many ideas came in just now. Please try again in an hour.'
        : 'Could not send your idea. Please try again.'
      return
    }

    sent.value = true
    track('feedback_sent', { name: 'visitor_idea' })
  }

  return { message, fieldError, sendError, sending, sent, send }
}
