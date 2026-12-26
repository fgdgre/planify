import { createCaptcha } from '../lib/captcha'

export const useCaptcha = () => createCaptcha({ siteKey: String(useRuntimeConfig().public.turnstileSiteKey ?? '') })
