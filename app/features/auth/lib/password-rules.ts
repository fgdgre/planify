import type { FieldRules } from '@shared/lib/validation'
import { AUTH_VALIDATION_MESSAGES } from '@shared/constants/auth-error-messages'

export const PASSWORD_MIN_LENGTH = 8

export const NEW_PASSWORD_RULES: FieldRules = {
  required: { message: AUTH_VALIDATION_MESSAGES.password.required },
  length: { min: { value: PASSWORD_MIN_LENGTH, message: AUTH_VALIDATION_MESSAGES.password.minLength } },
  hasLetter: { message: AUTH_VALIDATION_MESSAGES.password.hasLetter },
  hasSpecialCharacter: { message: AUTH_VALIDATION_MESSAGES.password.hasSpecialCharacter },
}
