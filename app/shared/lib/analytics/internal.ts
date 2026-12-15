import { INTERNAL_ACCOUNT_IDS, INTERNAL_BROWSER_KEY } from './config'

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>

const SAVED = '1'

export function isInternalAccount(userId: string | null | undefined, ids: readonly string[] = INTERNAL_ACCOUNT_IDS): boolean {
  if (!userId) return false

  const id = userId.toLowerCase()
  return ids.some((internalId) => internalId.toLowerCase() === id)
}

export function isInternalBrowser(storage: FlagStorage | undefined): boolean {
  try {
    return storage?.getItem(INTERNAL_BROWSER_KEY) === SAVED
  } catch {
    return false
  }
}

export function rememberInternalBrowser(storage: FlagStorage | undefined): void {
  try {
    storage?.setItem(INTERNAL_BROWSER_KEY, SAVED)
  } catch {
    return
  }
}
