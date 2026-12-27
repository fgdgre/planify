import { ref } from 'vue'
import { isDemoMode } from '@shared/api/demo'
import { EdgeFunctionError } from '@shared/api/edge-functions'
import { useToast } from '@shared/lib/toast'
import { getGoogleConnectErrorMessage } from '../constants/connect-errors'
import { useGoogleCalendar } from './useGoogleCalendar'

export const useConnectGoogle = () => {
  const { connectGoogle } = useGoogleCalendar()
  const { showToast, showErrorToast } = useToast()

  const isConnecting = ref(false)

  const connect = async () => {
    if (isDemoMode()) {
      showToast({ title: "Connecting accounts isn't available in the demo", color: 'primary', duration: 3000, showProgress: true })
      return
    }

    isConnecting.value = true

    try {
      await connectGoogle()
    } catch (error) {
      const code = error instanceof EdgeFunctionError ? error.code : null
      showErrorToast({ title: 'Google account not connected', description: getGoogleConnectErrorMessage(code) })
    } finally {
      isConnecting.value = false
    }
  }

  return { connect, isConnecting }
}
