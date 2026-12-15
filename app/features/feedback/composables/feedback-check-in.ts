import { computed, ref, watch } from 'vue'
import { useDb } from '@shared/api/supabase'
import { isDemoMode } from '@shared/api/demo'
import { API } from '@shared/constants/api'
import { track } from '@shared/lib/analytics'
import { CHECK_IN_FOLLOW_UPS, FEEDBACK_MESSAGE_MAX, type CheckInRating } from '../constants/feedback'
import { feedbackNoteSchema, firstIssueOf } from '../schemas/feedback'
import { useFeedback } from './feedback'

type CheckInStep = 'hidden' | 'question' | 'details' | 'thanks'

export const useFeedbackCheckIn = () => {
  const supabase = useDb()
  const { send } = useFeedback()

  const step = ref<CheckInStep>('hidden')
  const rating = ref<CheckInRating | null>(null)
  const note = ref('')
  const answeredOn = ref('')
  const fieldError = ref('')
  const sendError = ref('')
  const sending = ref(false)

  const followUp = computed(() => (rating.value ? CHECK_IN_FOLLOW_UPS[rating.value] : ''))

  watch(note, () => {
    fieldError.value = ''
    sendError.value = ''
  })

  const load = async () => {
    if (isDemoMode()) return

    const { data, error } = await supabase.rpc(API.RPC.FEEDBACK_CHECK_IN_DUE)
    if (error || data !== true) return

    step.value = 'question'
    track('section_view', { section: 'feedback_check_in' })
  }

  const answer = (value: CheckInRating) => {
    rating.value = value
    answeredOn.value = window.location.pathname
    step.value = 'details'
  }

  const submit = async () => {
    if (sending.value || rating.value === null) return

    const parsed = feedbackNoteSchema.safeParse(note.value)
    fieldError.value = firstIssueOf(parsed)
    if (!parsed.success) return

    sending.value = true
    sendError.value = ''
    const result = await send({
      source: 'check_in',
      kind: 'check_in',
      rating: rating.value,
      message: parsed.data,
      page: answeredOn.value,
    })
    sending.value = false

    if (!result.ok) {
      sendError.value = result.error
      return
    }

    step.value = 'thanks'
  }

  const keepPickedAnswer = () => {
    if (step.value !== 'details' || sending.value || rating.value === null) return

    void send({
      source: 'check_in',
      kind: 'check_in',
      rating: rating.value,
      message: note.value.trim().slice(0, FEEDBACK_MESSAGE_MAX),
      page: answeredOn.value,
    })
  }

  const dismiss = () => {
    if (sending.value) return

    if (step.value === 'question') void send({ source: 'check_in', kind: 'check_in_dismissed' })
    keepPickedAnswer()
    step.value = 'hidden'
  }

  return { step, rating, note, fieldError, sendError, sending, followUp, load, answer, submit, dismiss, keepPickedAnswer }
}
