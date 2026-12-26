import { useDb } from '@shared/api/supabase'
import {
  validateField,
  validateForm,
  type ValidationSchema
} from "@shared/lib/validation";
import { useToast } from "@shared/lib/toast";
import { AUTH_VALIDATION_MESSAGES } from "@shared/constants/auth-error-messages";
import { ROUTES } from "@shared/constants/routes";
import { currentAttribution, track } from "@shared/lib/analytics";
import { isCaptchaRefusal } from "../lib/captcha";
import { NEW_PASSWORD_RULES } from "../lib/password-rules";
import { useCaptcha } from "./captcha";

export const useSignup = () => {
  const supabase = useDb()
  const { showSuccessToast } = useToast()
  const captcha = useCaptcha()

  const loading = ref(false)
  const formData = ref({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  })

  const formErrorMessage = ref('')

  const passwordInputType = ref<'password' | 'text'>('password')

  const touchedFields = ref({
    firstName: false,
    lastName: false,
    email: false,
    password: false,
  })

  const schema: ValidationSchema = {
    firstName: {
      required: { message: 'First name is required' },
    },
    email: {
      required: { message: AUTH_VALIDATION_MESSAGES.email.required },
    },
    password: NEW_PASSWORD_RULES,
  }

  const errorMessages = ref<Record<string, string>>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  })

  const touchAllFields = () => {
    touchedFields.value.firstName = true
    touchedFields.value.lastName = true
    touchedFields.value.email = true
    touchedFields.value.password = true
  }

  const _validateField = (value: string, key: keyof typeof touchedFields.value) => {
    if (!schema[key]) return
    const { error } = validateField(value, schema[key])
    errorMessages.value[key] = error || ''
  }

  const handleFieldChange = (value: string, key: keyof typeof touchedFields.value) => {
    if (touchedFields.value[key]) _validateField(value, key)
  }

  const handleFieldBlur = (key: keyof typeof touchedFields.value) => {
    if (!touchedFields.value[key]) {
      touchedFields.value[key] = true
      _validateField(formData.value[key], key)
    }
  }

  const signup = async () => {
    touchAllFields()
    formErrorMessage.value = ''
    errorMessages.value = { firstName: '', lastName: '', email: '', password: '' }

    const signupData = {
      firstName: formData.value.firstName.trim(),
      lastName: formData.value.lastName.trim(),
      email: formData.value.email.trim(),
      password: formData.value.password,
    }

    const { error: validationError } = validateForm(
      { firstName: signupData.firstName, email: signupData.email, password: signupData.password },
      schema
    )
    if (validationError) errorMessages.value = { ...errorMessages.value, ...validationError }

    if (errorMessages.value.firstName || errorMessages.value.email || errorMessages.value.password) return

    try {
      loading.value = true
      track('form_submit', { name: 'signup', auth_method: 'password' })

      const attribution = currentAttribution()

      const { data, error } = await supabase.auth.signUp({
        email: signupData.email,
        password: signupData.password,
        options: {
          captchaToken: await captcha.getToken(),
          emailRedirectTo: `${window.location.origin}/confirm`,
          data: {
            first_name: signupData.firstName,
            last_name: signupData.lastName || null,
            ...(attribution && { attribution }),
          },
        },
      })

      if (error) {
        captcha.renew()
        formErrorMessage.value = isCaptchaRefusal(error) ? AUTH_VALIDATION_MESSAGES.form.captchaFailed : error.message
        return
      }

      track('signup_success', { auth_method: 'password', is_confirmation_required: !data.session })

      if (!data.session) {
        showSuccessToast({ title: "Success", description: "Account created. Check your email to confirm, then come back to sign in." })
        navigateTo(ROUTES.CONFIRM)
        return
      }

    } finally {
      loading.value = false
    }
  }

  return {
    captcha,
    loading,
    formData,
    formErrorMessage,
    passwordInputType,
    touchedFields,
    errorMessages,
    signup,
    handleFieldChange,
    handleFieldBlur,
  }
}
