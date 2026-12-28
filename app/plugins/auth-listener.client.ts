import type { Pinia } from 'pinia'
import { onDbClientCreated } from '@shared/api/supabase'
import { useUserStore } from '@entities/user'
import { useSettingsStore } from '@features/settings'
import { dropPushSubscription, keepPushOnlyFor } from '@shared/lib/push'
import { emptyStores, rememberStores } from '@shared/lib/private-stores'
import { ROUTES } from '@shared/constants/routes'

export default defineNuxtPlugin(({ $pinia }) => {
  rememberStores($pinia as Pinia)

  const userStore = useUserStore()
  const settingsStore = useSettingsStore()

  // Subscribe only once the client exists, so this plugin never forces its creation
  // (marketing pages must not build a client).
  onDbClientCreated((supabase) => {
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        userStore.setClear()
        settingsStore.setUserPreferences(null)
        emptyStores()
        void dropPushSubscription().catch(() => undefined)
        return
      }

      if (session?.user) {
        userStore.setUser(session.user)
        void keepPushOnlyFor(session.user.id).catch(() => undefined)
      }

      // A recovery link signs the user in; make sure they land on the form that
      // sets a new password rather than anywhere else in the app.
      if (event === 'PASSWORD_RECOVERY') {
        navigateTo(ROUTES.RESET_PASSWORD)
      }
    })
  })
})
