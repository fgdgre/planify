import { useDb } from '@shared/api/supabase'
import { useToast } from '@shared/lib/toast'
import { API } from '@shared/constants/api'
import { useUserStore } from '@entities/user'
import { ACTIVITY_LOG_PAGE_SIZE, useActivityLogStore } from '../stores/activity-log'
import { activityLogResponseSchema } from '../schemas/activity-log'

const sanitizeSearchTerm = (raw: string) =>
  raw.replace(/[,()*%]/g, ' ').replace(/\s+/g, ' ').trim()

const RESTORE_FAILURES: Record<string, string> = {
  gone: 'It was deleted later. Restore that entry first.',
  not_found: 'This can no longer be restored.',
  account_gone: 'Its Google account is no longer connected.',
}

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

  const restoreChange = async (id: string) => {
    if (activityLogStore.restoring) return

    activityLogStore.setRestoring(true)
    const { data, error } = await supabase.rpc('restore_change', { entry_id: id })
    activityLogStore.setRestoring(false)

    if (error || data !== 'restored') {
      useToast().showErrorToast({
        title: 'Not restored',
        description: RESTORE_FAILURES[data ?? ''] ?? 'Something went wrong. Try again.',
      })
      return
    }

    useToast().showSuccessToast({ title: 'Restored' })
    await refreshActivity()
  }

  return { restoreChange, fetchActivity, loadMoreActivity, refreshActivity }
}
