import { useDb } from '@shared/api/supabase'
import { useToast } from "@shared/lib/toast"
import { useUserStore } from "@entities/user";
import { clearDrafts } from '@shared/lib/drafts'
import { track } from "@shared/lib/analytics";

export const useLogout = () => {
  const supabase = useDb()
  const userStore = useUserStore()
  const { showErrorToast } = useToast()

  const loading = ref(false)

  const logout = async () => {
    try {
      track('logout')

      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if(error) {
        showErrorToast({
          title: "Error",
          description: error.message,
        })
        return
      }

      userStore.setClear()
      clearDrafts()
      navigateTo('/login', { replace: true })
    } catch {
      showErrorToast({ title: "Error", description: "Could not sign out. Please try again." })
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    logout,
  }
}
