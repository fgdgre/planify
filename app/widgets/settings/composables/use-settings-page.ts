import { useConnectGoogle, useGoogleCalendar, getGoogleConnectErrorMessage } from '@features/integrations/google-calendar'
import { EdgeFunctionError } from '@shared/api/edge-functions'
import { useGoogleCalendarStore } from '@entities/google-account'
import { useUserStore } from '@entities/user'
import { useSettings } from '@features/settings'
import { useToast } from '@shared/lib/toast'

const GOOGLE_QUERY_KEYS = ['google_code', 'google_state', 'google_error', 'google_connected'] as const

export const useSettingsPage = () => {
  const route = useRoute()
  const router = useRouter()
  const { completeGoogleConnection, fetchConnectedAccounts, deleteAccount, syncAllAccounts } = useGoogleCalendar()
  const { connect: connectGoogle, isConnecting } = useConnectGoogle()
  const { getUserPreferences, syncAccountColors } = useSettings()
  const { showSuccessToast, showErrorToast } = useToast()
  const googleCalendarStore = useGoogleCalendarStore()
  const userStore = useUserStore()
  const { accounts, accountsLoaded, isLoading } = storeToRefs(googleCalendarStore)

  const isAccountsRequestDone = ref(false)
  const accountsStatus = computed(() => {
    if (accountsLoaded.value) return 'ready'
    return isAccountsRequestDone.value ? 'failed' : 'loading'
  })

  const isColorsDirty = ref(false)
  const isColorsSaving = ref(false)
  const colorsSaveSignal = ref(0)
  const colorsDiscardSignal = ref(0)

  const requestColorsSave = () => {
    colorsSaveSignal.value++
  }

  const requestColorsDiscard = () => {
    colorsDiscardSignal.value++
  }

  /**
   * The Google OAuth callback lands here with either `google_code` + `google_state`
   * (consent granted) or `google_error`. The query is stripped *before* the
   * completion request so a reload can never replay a one-time code.
   * Resolves to true when a new account was connected.
   */
  const handleGoogleCallbackQuery = async (): Promise<boolean> => {
    const query = route.query
    const hasGoogleQuery = GOOGLE_QUERY_KEYS.some((key) => key in query)

    if (!hasGoogleQuery) return false

    const code = typeof query.google_code === 'string' ? query.google_code : null
    const state = typeof query.google_state === 'string' ? query.google_state : null
    const errorCode = typeof query.google_error === 'string' ? query.google_error : null

    const remaining = { ...query }
    for (const key of GOOGLE_QUERY_KEYS) delete remaining[key]
    await router.replace({ query: remaining })

    if (errorCode) {
      showErrorToast({ title: 'Google account not connected', description: getGoogleConnectErrorMessage(errorCode) })
      return false
    }

    if (!code || !state) return false

    try {
      const account = await completeGoogleConnection(code, state)
      showSuccessToast({ title: 'Google account connected', description: account.email })
      return true
    } catch (error) {
      const codeFromFunction = error instanceof EdgeFunctionError ? error.code : null
      showErrorToast({ title: 'Google account not connected', description: getGoogleConnectErrorMessage(codeFromFunction) })
      return false
    }
  }

  onMounted(async () => {
    if (!userStore.user) return

    const connected = await handleGoogleCallbackQuery()

    await getUserPreferences(userStore.user.id)
    // Settings is where accounts get connected and removed, so always show the fresh list here.
    await fetchConnectedAccounts({ force: true })
    isAccountsRequestDone.value = true
    await syncAccountColors(userStore.user.id, googleCalendarStore.accounts)

    if (connected) {
      // List the new account's calendars and pull its events now, not on the next calendar visit.
      void syncAllAccounts()
    }
  })

  return {
    accounts,
    accountsStatus,
    isLoading,
    isConnecting,
    connectGoogle,
    deleteAccount,
    isColorsDirty,
    isColorsSaving,
    colorsSaveSignal,
    colorsDiscardSignal,
    requestColorsSave,
    requestColorsDiscard,
  }
}
