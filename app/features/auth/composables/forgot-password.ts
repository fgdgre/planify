import { useDb } from '@shared/api/supabase'
import {
  validateField,
  validateForm,
  type ValidationSchema
} from "@shared/lib/validation";
import { AUTH_VALIDATION_MESSAGES } from "@shared/constants/auth-error-messages";
import { ROUTES } from "@shared/constants/routes";
import { useToast } from "@shared/lib/toast";
import { isCaptchaRefusal } from "../lib/captcha";
import { useCaptcha } from "./captcha";

export const useForgotPassword = () => {
  const supabase = useDb()
  const { showSuccessToast, showErrorToast } = useToast()
  const captcha = useCaptcha()

  const loading = ref(false)
  const formData = ref({
    email: '',
  })

  const formErrorMessage = ref('')

  const touchedFields = ref({
    email: false,
  })

  const schema: ValidationSchema = {
    email: {
      required: { message: AUTH_VALIDATION_MESSAGES.email.required },
      email: { message: AUTH_VALIDATION_MESSAGES.email.invalid },
    },
  }

  const errorMessages = ref<Record<keyof typeof schema, string>>({
    email: '',
  })

  const _validateField = (value: string, key: 'email') => {
    const { error } = validateField(value, schema[key])
    errorMessages.value[key] = error ?? ''
  }

  const handleFieldChange = (value: string, key: 'email') => {
    if (touchedFields.value[key]) {
      _validateField(value, key)
    }
  }

  const handleFieldBlur = (key: 'email') => {
    if (!touchedFields.value[key]) {
      touchedFields.value[key] = true
      _validateField(formData.value[key], key)
    }
  }

  const changePassword = async () => {
    touchedFields.value.email = true
    formErrorMessage.value = ''

    const payload = { email: formData.value.email.trim() }
    const { error: validationError } = validateForm(payload, schema)
    if (validationError) {
      errorMessages.value = { ...errorMessages.value, ...validationError }
      return
    }

    try {
      loading.value = true

      // Same origin-derived pattern as signup/google-auth. The previous
      // runtimeConfig value was never set in CI, producing "undefined/reset-password".
      // The URL must be in Supabase Auth → URL Configuration → Redirect URLs.
      const { error } = await supabase.auth.resetPasswordForEmail(payload.email, {
        captchaToken: await captcha.getToken(),
        redirectTo: `${window.location.origin}${ROUTES.RESET_PASSWORD}`,
      })

      if (error) captcha.renew()

      if (isCaptchaRefusal(error)) {
        formErrorMessage.value = AUTH_VALIDATION_MESSAGES.form.captchaFailed
        return
      }

      if (error && !error.status) {
        showErrorToast({ title: 'Could not send reset email', description: 'Check your connection and try again.' })
        return
      }

      showSuccessToast({
        title: 'Check your inbox',
        description: 'If this email is registered, a password reset link is on its way.',
      })

      await navigateTo(ROUTES.LOGIN)
    } finally {
      loading.value = false
    }
  }

  return {
    captcha,
    loading,
    formData,
    formErrorMessage,
    touchedFields,
    errorMessages,
    changePassword,
    handleFieldChange,
    handleFieldBlur,
  }
}
