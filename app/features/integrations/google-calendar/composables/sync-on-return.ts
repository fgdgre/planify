import { useEventListener } from '@vueuse/core'
import { isDemoMode } from '@shared/api/demo'
import { useGoogleCalendar } from './useGoogleCalendar'

export const useSyncOnReturn = () => {
  if (isDemoMode()) return

  const { syncAllAccounts } = useGoogleCalendar()

  useEventListener(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncAllAccounts()
  })
}
