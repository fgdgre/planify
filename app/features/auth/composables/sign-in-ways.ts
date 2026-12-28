import { computed, ref, watch } from 'vue'
import type { UserIdentity } from '@supabase/supabase-js'
import { useDb } from '@shared/api/supabase'
import { useUserStore } from '@entities/user'

const FALLBACK_ERROR = 'Could not remove this Google account. Please try again.'
const ERRORS: Record<string, string> = {
  manual_linking_disabled: 'Removing a Google account is not switched on yet.',
  single_identity_not_deletable: 'This is the only way to sign in, so it has to stay.',
}

export const useSignInWays = () => {
  const supabase = useDb()
  const userStore = useUserStore()

  const identities = ref<UserIdentity[]>([])
  const loading = ref(false)
  const error = ref('')

  const accountEmail = computed(() => userStore.user?.email?.toLowerCase() ?? '')

  const ways = computed(() =>
    identities.value.map((identity) => {
      const email = String(identity.identity_data?.email ?? '')
      const isGoogle = identity.provider === 'google'
      const isSameEmail = email.toLowerCase() === accountEmail.value

      return {
        identity,
        email,
        label: isGoogle ? 'Google' : 'Email and password',
        isBound: isGoogle && isSameEmail,
        canRemove: isGoogle && !isSameEmail && identities.value.length > 1,
      }
    }),
  )

  const load = async () => {
    const { data } = await supabase.auth.getUserIdentities()
    if (data) identities.value = data.identities
  }

  const remove = async (identity: UserIdentity) => {
    loading.value = true
    error.value = ''

    const { error: failure } = await supabase.auth.unlinkIdentity(identity)
    if (failure) {
      error.value = ERRORS[failure.code ?? ''] ?? FALLBACK_ERROR
    } else {
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' })
      if (signOutError) error.value = 'The Google account is removed, but your other devices could not be signed out.'
      await load()
    }

    loading.value = false
  }

  watch(accountEmail, load, { immediate: true })

  return { ways, loading, error, remove }
}
