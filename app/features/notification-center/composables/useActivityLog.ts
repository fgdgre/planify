import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useUserStore } from '@entities/user'
import { ACTIVITY_LOG_PAGE_SIZE, useActivityLogStore } from '../stores/activity-log'
import { activityLogResponseSchema } from '../schemas/activity-log'

const sanitizeSearchTerm = (raw: string) =>
  raw.replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()

export const useActivityLog = () => {
  const activityLogStore = useActivityLogStore()
  const { user } = storeToRefs(useUserStore())
  const supabase = useDb()

  const fetchActivity = async ({ reset = false }: { reset?: boolean } = {}) => {
    const userId = user.value?.id
    if (!userId) return
    if (activityLogStore.loading) return
    if (!reset && !activityLogStore.hasMore && activityLogStore.entries.length > 0) return

    if (reset) activityLogStore.resetList()

    activityLogStore.setError(null)
    activityLogStore.setLoading(true)

    const page = activityLogStore.page
    const from = page * ACTIVITY_LOG_PAGE_SIZE
    const to = from + ACTIVITY_LOG_PAGE_SIZE - 1

    let query = supabase
      .from(API.TABLES.ACTIVITY_LOG)
      .select('*', { count: 'exact' })
      .eq('user_id', userId)

    const term = sanitizeSearchTerm(activityLogStore.search)
    if (term) {
      query = query.or(`title.ilike.%${term}%,details.ilike.%${term}%,action.ilike.%${term.replace(/ /g, "_")}%`)
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, to)

    activityLogStore.setLoading(false)

    if (error) {
      activityLogStore.setError(error.message)
      return
    }

    const parsed = activityLogResponseSchema.safeParse(data ?? [])

    if (!parsed.success) {
      activityLogStore.setError('Invalid activity log response')
      return
    }

    if (page === 0) {
      activityLogStore.setEntries(parsed.data)
    } else {
      activityLogStore.appendEntries(parsed.data)
    }
    activityLogStore.setTotal(count ?? parsed.data.length)
    activityLogStore.setPage(page + 1)
  }

  const loadMoreActivity = async () => {
    if (activityLogStore.loading || !activityLogStore.hasMore) return
    await fetchActivity()
  }

  const refreshActivity = async () => {
    await fetchActivity({ reset: true })
  }

  return { fetchActivity, loadMoreActivity, refreshActivity }
}
