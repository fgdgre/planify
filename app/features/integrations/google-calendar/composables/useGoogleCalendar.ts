import { useDb } from '@shared/api/supabase'
import { useToast } from "@shared/lib/toast";
import { useGoogleAccounts, useGoogleCalendarStore } from "@entities/google-account";
import { pickStaleAccountIds } from "@features/integrations/google-calendar/helpers/sync";
import { API } from '@shared/constants/api'
import { callEdgeFunction } from '@shared/api/edge-functions'

const QUIET_FAILURES = ['google_reconnect_needed', 'google_not_set_up']

/** Shared across composable instances so overlapping callers join one sync run instead of starting another. */
let inflightSync: Promise<boolean> | null = null

export const useGoogleCalendar = () => {
  const supabase = useDb()

  const { showErrorToast } = useToast()
  const googleCalendarStore = useGoogleCalendarStore()
  const { fetchConnectedAccounts } = useGoogleAccounts()

  const connectGoogle = async () => {
    const { url } = await callEdgeFunction<{ url?: string }>(API.FUNCTIONS.GOOGLE_OAUTH_START, {
      method: 'GET',
      query: { app_origin: window.location.origin },
    })

    if (!url) {
      throw new Error('OAuth URL not returned')
    }

    window.location.href = url
  }

  /**
   * Finishes a Google connection started by `connectGoogle`. The callback
   * function sends the browser back to /app/settings with `code` + `state`;
   * this call hands them to `google-oauth-complete` together with the user's
   * own JWT, which is what binds the Google tokens to the right account.
   */
  const completeGoogleConnection = async (code: string, state: string) => {
    const { account } = await callEdgeFunction<{ ok: true; account: { email: string; display_name: string | null } }>(
      API.FUNCTIONS.GOOGLE_OAUTH_COMPLETE,
      { body: { code, state } },
    )

    return account
  }

  /** Refreshes the `google_calendars` rows for one account from Google's calendarList. */
  const listCalendars = async (googleAccountId: string) => {
    try {
      await callEdgeFunction(API.FUNCTIONS.GOOGLE_LIST_CALENDARS, { body: { googleAccountId } })
      googleCalendarStore.markCalendarsListed(googleAccountId)
      return true
    } catch (error: any) {
      if (QUIET_FAILURES.includes(error?.code)) return false

      showErrorToast({ title: 'Error', description: 'Failed to load calendars' })
      console.error('Error loading calendars:', error?.code ?? error?.message)
      return false
    }
  }

  /** Asks the edge function to pull one account's events from Google into `calendar_events`. */
  const syncEvents = async (googleAccountId: string) => {
    try {
      await callEdgeFunction(API.FUNCTIONS.GOOGLE_SYNC_EVENTS, { body: { googleAccountId } })
      googleCalendarStore.markSynced(googleAccountId, Date.now())
      return true
    } catch (error: any) {
      console.error('Error syncing events:', error?.code ?? error?.message)
      return false
    }
  }

  /**
   * Syncs every connected account whose cache is older than SYNC_TTL_MS (every
   * account when `force`). Calendars are listed once per session per account,
   * or again on a forced refresh, since the list rarely changes. Resolves to
   * true when at least one account synced; open views reload via `syncVersion`.
   */
  const syncAllAccounts = async (options: { force?: boolean } = {}): Promise<boolean> => {
    if (inflightSync) return inflightSync

    const accountIds = googleCalendarStore.accounts.map((account) => account.id)
    const staleIds = pickStaleAccountIds(accountIds, googleCalendarStore.syncedAt, Date.now(), {
      force: options.force,
    })

    if (!staleIds.length) return false

    inflightSync = (async () => {
      googleCalendarStore.setLoading(true)

      try {
        const results = await Promise.all(
          staleIds.map(async (googleAccountId) => {
            if (options.force || !googleCalendarStore.calendarsListed[googleAccountId]) {
              const listed = await listCalendars(googleAccountId)
              if (!listed) return false
            }

            return syncEvents(googleAccountId)
          }),
        )

        const synced = results.some(Boolean)

        if (synced) {
          googleCalendarStore.bumpSyncVersion()
        }

        if (!results.every(Boolean)) await fetchConnectedAccounts()

        return synced
      } finally {
        googleCalendarStore.setLoading(false)
        inflightSync = null
      }
    })()

    return inflightSync
  }

  const deleteAccount = async (accountId: string) => {
    try {
      googleCalendarStore.setLoading(true)

      const { error } = await supabase
        .from(API.TABLES.GOOGLE_ACCOUNTS)
        .delete()
        .eq('id', accountId)

      if (error) {
        showErrorToast({ title: 'Error', description: error.message })
        return
      }

      googleCalendarStore.setAccounts(
        googleCalendarStore.accounts.filter((a) => a.id !== accountId)
      )
    } catch (error: any) {
      showErrorToast({ title: 'Error', description: error.message })
    } finally {
      googleCalendarStore.setLoading(false)
    }
  }

  return {
    connectGoogle,
    completeGoogleConnection,
    fetchConnectedAccounts,
    listCalendars,
    syncEvents,
    syncAllAccounts,
    deleteAccount,
  }
}
