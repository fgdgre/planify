import { useDb } from '@shared/api/supabase'
import {
  validateField,
  validateForm,
  type ValidationSchema
} from "@shared/lib/validation";
import { useUserStore } from "@entities/user";
import { AUTH_VALIDATION_MESSAGES } from "@shared/constants/auth-error-messages";
import { ROUTES } from "@shared/constants/routes";
import { safeRedirectPath } from "@shared/lib/safe-redirect";
import { track } from "@shared/lib/analytics";
import { isCaptchaRefusal } from "../lib/captcha";
import { useCaptcha } from "./captcha";

export const useLogin = () => {
  const supabase = useDb()

  const userStore = useUserStore()
  const captcha = useCaptcha()

  const loading = ref(false)
  const formData = ref({
    email: '',
    password: '',
  })

  const formErrorMessage = ref('')

  const passwordInputType = ref<'password' | 'text'>('password')

// Validation
  const touchedFields = ref({
    email: false,
    password: false,
  })

  const errorMessages = ref<Record<keyof typeof schema, string>>({
    email: '',
    password: '',
  })

  const schema: ValidationSchema = {
    email: {
      required: { message: AUTH_VALIDATION_MESSAGES.email.required },
    },
    password: { required: { message: AUTH_VALIDATION_MESSAGES.password.required } },
  }

  const touchAllFields = () => {
    touchedFields.value.email = true
    touchedFields.value.password = true
  }

  const _validateField = (value: string, key: 'email' | 'password') => {
    const { error } = validateField(value, schema[key])

    if (error) {
      errorMessages.value[key] = error
    } else {
      errorMessages.value[key] = ''
    }
  }

  const handleFieldChange = (value: string, key: 'email' | 'password') => {
    if (touchedFields.value[key]) {
      _validateField(value, key)
    }
  }

  const handleFieldBlur = (key: 'password' | 'email') => {
    if (!touchedFields.value[key]) {
      touchedFields.value[key] = true
      _validateField(formData.value[key], key)
    }
  }

  const login = async () => {
    touchAllFields()
    formErrorMessage.value = ''

    const loginData = {
      email: formData.value.email.trim(),
      password: formData.value.password,
    }

    const { error: validationError } = validateForm(loginData, schema)
    if (validationError) {
      errorMessages.value = { ...validationError }
    }

    if (errorMessages.value.email || errorMessages.value.password) {
      return
    }

    try {
      loading.value = true
      track('form_submit', { name: 'login', auth_method: 'password' })

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginData.email,
        password: loginData.password,
        options: { captchaToken: await captcha.getToken() },
      })

      if (error) {
        captcha.renew()
        if (isCaptchaRefusal(error)) {
          formErrorMessage.value = AUTH_VALIDATION_MESSAGES.form.captchaFailed
        } else if (error.message === 'Invalid login credentials') {
          formErrorMessage.value = AUTH_VALIDATION_MESSAGES.form.invalidLoginData
        } else {
          formErrorMessage.value = error.message
        }
      } else {
        track('login_success', { auth_method: 'password' })
        userStore.setUser(data.user)
        navigateTo(safeRedirectPath(useRoute().query.redirectTo, ROUTES.HOME))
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
    login,
    handleFieldChange,
    handleFieldBlur,
  }
}
