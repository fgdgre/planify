import { computed, ref } from 'vue'
import { isDemoMode } from '@shared/api/demo'
import { useDb } from '@shared/api/supabase'
import { AUTH_VALIDATION_MESSAGES } from '@shared/constants/auth-error-messages'
import { validateField } from '@shared/lib/validation'
import { useUserStore } from '@entities/user'

const CANNOT_BE_USED = 'This address cannot be used. Try another one.'
const FALLBACK_ERROR = 'Could not change the email. Please try again.'
const ERRORS: Record<string, string> = {
  email_exists: CANNOT_BE_USED,
  email_address_invalid: CANNOT_BE_USED,
  email_address_not_authorized: 'Planify cannot send emails to this address yet.',
  over_email_send_rate_limit: 'Too many emails were sent. Try again in an hour.',
}

const RULES = {
  required: { message: AUTH_VALIDATION_MESSAGES.email.required },
  email: { message: AUTH_VALIDATION_MESSAGES.email.invalid },
}

export const useChangeEmail = () => {
  const supabase = useDb()
  const userStore = useUserStore()

  const loading = ref(false)
  const error = ref('')
  const pending = ref('')

  const currentEmail = computed(() => userStore.user?.email ?? '')
  const waitingFor = computed(() => (pending.value === currentEmail.value ? '' : pending.value))

  const load = async () => {
    const { data } = await supabase.auth.getUser()
    if (!data.user) return

    userStore.setUser(data.user)
    pending.value = data.user.new_email ?? ''
  }

  const save = async (value: string) => {
    if (loading.value) return

    const email = value.trim().toLowerCase()
    const { error: invalid } = validateField(email, RULES)
    error.value = invalid || (email === currentEmail.value.toLowerCase() ? 'This is already your email.' : '')
    if (error.value) return

    if (isDemoMode()) {
      error.value = 'The email cannot be changed in the demo.'
      return
    }

    loading.value = true
    pending.value = ''
    const { data, error: failure } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: `${window.location.origin}/confirm` },
    )
    loading.value = false

    if (failure) {
      error.value = ERRORS[failure.code ?? ''] ?? FALLBACK_ERROR
      return
    }

    userStore.setUser(data.user)
    pending.value = data.user.new_email ?? ''
  }

  return { currentEmail, waitingFor, loading, error, load, save }
}
