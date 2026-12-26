type TurnstileOptions = {
  sitekey: string
  appearance: 'interaction-only'
  theme: 'light'
  size: 'flexible'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': () => boolean
  'before-interactive-callback': () => void
}

export type Turnstile = {
  render: (box: HTMLElement, options: TurnstileOptions) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

export type Captcha = {
  isOn: boolean
  mount: (element: HTMLElement) => Promise<void>
  unmount: () => void
  getToken: () => Promise<string | undefined>
  renew: () => void
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const WAIT_MS = 10_000
const WAIT_FOR_PERSON_MS = 120_000

let script: Promise<Turnstile> | null = null

export const loadTurnstile = (): Promise<Turnstile> => {
  script ??= new Promise<Turnstile>((resolve, reject) => {
    const tag = document.createElement('script')
    const fail = () => {
      tag.remove()
      script = null
      reject(new Error('The security check could not load.'))
    }

    tag.src = SCRIPT_URL
    tag.async = true
    tag.onerror = fail
    tag.onload = () => {
      const { turnstile } = window as unknown as { turnstile?: Turnstile }
      if (turnstile) resolve(turnstile)
      else fail()
    }
    document.head.append(tag)
  })

  return script
}

export const createCaptcha = ({ siteKey, load = loadTurnstile }: { siteKey: string; load?: () => Promise<Turnstile> }): Captcha => {
  let box: HTMLElement | null = null
  let turnstile: Turnstile | null = null
  let widgetId = ''
  let token: string | undefined
  let hasFailed = false
  let needsPerson = false
  let answer: ((token?: string) => void) | null = null

  const settle = (value?: string) => {
    answer?.(value)
    answer = null
  }

  const fail = () => {
    hasFailed = true
    settle()
  }

  const start = async () => {
    hasFailed = false

    try {
      const loaded = await load()
      if (!box) return

      turnstile = loaded
      widgetId = loaded.render(box, {
        sitekey: siteKey,
        appearance: 'interaction-only',
        theme: 'light',
        size: 'flexible',
        callback: (value) => {
          hasFailed = false
          needsPerson = false
          if (answer) settle(value)
          else token = value
        },
        'expired-callback': () => { token = undefined },
        'error-callback': () => {
          fail()
          return true
        },
        'before-interactive-callback': () => { needsPerson = true },
      })
    } catch {
      fail()
    }
  }

  return {
    isOn: Boolean(siteKey),

    async mount(element) {
      if (!siteKey) return
      box = element
      await start()
    },

    unmount() {
      if (widgetId) turnstile?.remove(widgetId)
      box = null
      widgetId = ''
      token = undefined
      settle()
    },

    getToken() {
      const ready = token
      token = undefined
      if (ready || !box || hasFailed) return Promise.resolve(ready)

      settle()
      return new Promise((resolve) => {
        const lateFor = setTimeout(() => settle(), WAIT_FOR_PERSON_MS)
        const silentFor = setTimeout(() => { if (!needsPerson) settle() }, WAIT_MS)

        answer = (value) => {
          clearTimeout(lateFor)
          clearTimeout(silentFor)
          resolve(value)
        }
      })
    },

    renew() {
      token = undefined
      needsPerson = false
      if (widgetId) {
        hasFailed = false
        turnstile?.reset(widgetId)
      } else if (box) void start()
    },
  }
}

export const isCaptchaRefusal = (error: { code?: string } | null): boolean => error?.code === 'captcha_failed'
