import { useDb } from '@shared/api/supabase'
import { useToast } from "@shared/lib/toast";
import { ROUTES } from "@shared/constants/routes";
import { track } from "@shared/lib/analytics";

export const useGoogleAuth = () => {
  const supabase = useDb()
  const { showErrorToast } = useToast()

  const loading = ref(false)

  const signInWithGoogle = async () => {
    loading.value = true

    try {
      track('form_submit', { name: 'google_sign_in', auth_method: 'google' })

      const redirectTo = `${window.location.origin}${ROUTES.HOME}`

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      })

      if (error) {
        showErrorToast({ title: 'Error', description: error.message })
        loading.value = false
      }
    } catch (error: any) {
      showErrorToast({ title: 'Error', description: error?.message || 'Failed to start Google sign-in' })
      loading.value = false
    }
  }

  return {
    loading,
    signInWithGoogle,
  }
}
