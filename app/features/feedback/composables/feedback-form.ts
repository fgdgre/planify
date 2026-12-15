import { computed, ref, watch } from 'vue'
import { FEEDBACK_COUNTER_FROM, FEEDBACK_MESSAGE_MAX, FEEDBACK_PLACEHOLDERS, type FeedbackKind } from '../constants/feedback'
import { feedbackMessageSchema, firstIssueOf } from '../schemas/feedback'
import { useFeedback } from './feedback'

export const useFeedbackForm = () => {
  const { send } = useFeedback()

  const kind = ref<FeedbackKind>('idea')
  const message = ref('')
  const mayContact = ref(false)
  const fieldError = ref('')
  const sendError = ref('')
  const sending = ref(false)
  const sent = ref(false)

  const placeholder = computed(() => FEEDBACK_PLACEHOLDERS[kind.value])
  const remaining = computed(() => FEEDBACK_MESSAGE_MAX - message.value.length)
  const showsCounter = computed(() => remaining.value <= FEEDBACK_COUNTER_FROM)

  watch(message, () => {
    fieldError.value = ''
    sendError.value = ''
  })

  const submit = async () => {
    if (sending.value) return

    const parsed = feedbackMessageSchema.safeParse(message.value)
    fieldError.value = firstIssueOf(parsed)
    if (!parsed.success) return

    sending.value = true
    sendError.value = ''
    const result = await send({ source: 'settings', kind: kind.value, message: parsed.data, mayContact: mayContact.value })
    sending.value = false

    if (!result.ok) {
      sendError.value = result.error
      return
    }

    message.value = ''
    sent.value = true
  }

  const writeAnother = () => {
    sent.value = false
  }

  return { kind, message, mayContact, fieldError, sendError, sending, sent, placeholder, remaining, showsCounter, submit, writeAnother }
}
