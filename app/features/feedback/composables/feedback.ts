import { useDb } from '@shared/api/supabase'
import { isDemoMode } from '@shared/api/demo'
import { API } from '@shared/constants/api'
import { track } from '@shared/lib/analytics'
import { useUserStore } from '@entities/user'
import {
  FEEDBACK_DAILY_LIMIT_CODE,
  FEEDBACK_ERRORS,
  type FeedbackEntry,
  type FeedbackResult,
} from '../constants/feedback'

const describeContext = (release: string) => ({
  release,
  viewport: `${window.innerWidth}x${window.innerHeight}`,
  language: navigator.language,
})

export const useFeedback = () => {
  const supabase = useDb()
  const userStore = useUserStore()
  const release = String(useRuntimeConfig().public.appRelease ?? '')

  const send = async (entry: FeedbackEntry): Promise<FeedbackResult> => {
    if (isDemoMode()) return { ok: true }

    const userId = userStore.user?.id
    if (!userId) return { ok: false, error: FEEDBACK_ERRORS.signedOut }

    const { error } = await supabase.from(API.TABLES.FEEDBACK).insert({
      user_id: userId,
      source: entry.source,
      kind: entry.kind,
      message: 'message' in entry ? (entry.message ?? '').trim() : '',
      rating: 'rating' in entry ? entry.rating : null,
      may_contact: 'mayContact' in entry ? entry.mayContact : false,
      page: ('page' in entry && entry.page) || window.location.pathname,
      context: describeContext(release),
    })

    if (error) {
      const isDailyLimit = error.message.includes(FEEDBACK_DAILY_LIMIT_CODE)
      return { ok: false, error: isDailyLimit ? FEEDBACK_ERRORS.dailyLimit : FEEDBACK_ERRORS.failed }
    }

    track('feedback_sent', { name: entry.kind })
    return { ok: true }
  }

  return { send }
}
