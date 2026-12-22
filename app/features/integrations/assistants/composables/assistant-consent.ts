import { ref } from 'vue'
import { useDb } from '@shared/api/supabase'
import { ASSISTANT_ERROR_MESSAGES } from '../constants'
import { assistantName, describeReturnAddress, isSafeReturnUrl } from '../helpers/assistant'

export type ConsentRequest = {
  assistant: string
  email: string
  returnsTo: string
  isKnownAddress: boolean
}

const openPage = (url: string) => window.location.assign(url)

export const useAssistantConsent = (authorizationId: unknown, leave: (url: string) => void = openPage) => {
  const { oauth } = useDb().auth

  const request = ref<ConsentRequest | null>(null)
  const isLoading = ref(false)
  const isBusy = ref(false)
  const error = ref<string | null>(null)

  const goBack = (url: string) => {
    if (isSafeReturnUrl(url)) {
      leave(url)
      return true
    }

    error.value = ASSISTANT_ERROR_MESSAGES.unsafeReturn
    return false
  }

  const load = async () => {
    if (typeof authorizationId !== 'string' || !authorizationId) {
      error.value = ASSISTANT_ERROR_MESSAGES.noRequest
      return
    }

    isLoading.value = true
    error.value = null

    try {
      const { data, error: failure } = await oauth.getAuthorizationDetails(authorizationId)
      if (failure || !data) throw failure

      if ('redirect_url' in data) {
        goBack(data.redirect_url)
        return
      }

      request.value = {
        assistant: assistantName(data.client.name),
        email: data.user.email,
        ...describeReturnAddress(data.redirect_uri),
      }
    } catch {
      error.value = ASSISTANT_ERROR_MESSAGES.noRequest
    } finally {
      isLoading.value = false
    }
  }

  const answer = async (decision: 'approveAuthorization' | 'denyAuthorization') => {
    if (!request.value || isBusy.value) return

    isBusy.value = true
    error.value = null

    try {
      const { data, error: failure } = await oauth[decision](authorizationId as string, { skipBrowserRedirect: true })
      if (failure || !data) throw failure

      isBusy.value = goBack(data.redirect_url)
    } catch {
      error.value = ASSISTANT_ERROR_MESSAGES.notAnswered
      isBusy.value = false
    }
  }

  return {
    request,
    isLoading,
    isBusy,
    error,
    load,
    allow: () => answer('approveAuthorization'),
    deny: () => answer('denyAuthorization'),
  }
}
