import { ANALYTICS_OPT_OUT_KEY, ANALYTICS_OPT_OUT_PARAM } from './config'

type OptOutStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

interface OptOutInput {
  search: string
  storage: OptOutStorage | undefined
}

const SAVED = '1'

function attempt<T>(action: () => T, fallback: T): T {
  try {
    return action()
  } catch {
    return fallback
  }
}

export function resolveOptOut({ search, storage }: OptOutInput): boolean {
  const choice = new URLSearchParams(search).get(ANALYTICS_OPT_OUT_PARAM)

  if (choice === 'off') {
    attempt(() => storage?.setItem(ANALYTICS_OPT_OUT_KEY, SAVED), undefined)
    return true
  }
  if (choice === 'on') {
    attempt(() => storage?.removeItem(ANALYTICS_OPT_OUT_KEY), undefined)
    return false
  }

  return attempt(() => storage?.getItem(ANALYTICS_OPT_OUT_KEY) === SAVED, false)
}
