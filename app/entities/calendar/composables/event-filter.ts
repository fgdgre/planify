import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { useToast } from '@shared/lib/toast'
import { useGoogleCalendarStore } from '@entities/google-account'
import { mapCalendarEventRowToDisplay } from '../helpers'
import { INTERNAL_SOURCE_ID } from '../helpers/filters'
import { useCalendarStore } from '../stores/calendar'
import { useCalendarFiltersStore } from '../stores/calendar-filters'
import type { EventFilterOptions, ViewDateRange } from '../types'

const GRID_ROWS = 500
const TYPING_PAUSE = 250

let latest = 0

export const useEventFilter = () => {
  const supabase = useDb()
  const calendarStore = useCalendarStore()
  const googleCalendarStore = useGoogleCalendarStore()
  const store = useCalendarFiltersStore()
  const { showErrorToast } = useToast()

  const search = async (range?: ViewDateRange) => {
    const { person, account, answer, note, kind, priority } = store.filter
    const { data, error } = await supabase.rpc(API.RPC.FILTER_EVENTS, {
      term: store.searchQuery.trim() || undefined,
      person,
      account: account === INTERNAL_SOURCE_ID ? undefined : account,
      own_events: account === INTERNAL_SOURCE_ID,
      answer,
      has_note: note ? note === 'with' : undefined,
      kind,
      importance: priority,
      ...(range && { from_time: range.start, to_time: range.end, max_rows: GRID_ROWS }),
    })

    if (error) showErrorToast({ title: 'Error', description: error.message })
    return error ? null : (data ?? []).map(mapCalendarEventRowToDisplay)
  }

  const find = async () => {
    const run = ++latest

    if (!store.isFiltering) {
      store.setMatches(null)
      return
    }

    store.setFinding(true)
    const [shown, everywhere] = await Promise.all([
      calendarStore.viewRange ? search(calendarStore.viewRange) : [],
      store.asList ? search() : [],
    ])
    if (run !== latest) return

    store.setFinding(false)
    if (shown) store.setMatches(new Set(shown.map((event) => event.id)))
    if (everywhere) store.setFound(everywhere)
  }

  const loadOptions = async () => {
    const { data } = await supabase.rpc(API.RPC.EVENT_FILTER_OPTIONS)
    if (data) store.setOptions(data as unknown as EventFilterOptions)
  }

  const start = () => {
    const findSoon = useDebounceFn(find, TYPING_PAUSE)

    watch(() => store.searchQuery, (query) => (query.trim() ? findSoon() : find()))
    watch([() => store.filter, () => store.asList, () => calendarStore.viewRange, () => calendarStore.events], () => store.isFiltering ? find() : store.setMatches(null))
    watch([() => googleCalendarStore.syncVersion, () => googleCalendarStore.accounts.length], loadOptions, { immediate: true })
  }

  return { find, loadOptions, start }
}
