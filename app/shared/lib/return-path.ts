import { safeRedirectPath } from './safe-redirect'

const STORAGE_KEY = 'planify:return-path'
const MAX_AGE_MS = 10 * 60_000

export function rememberReturnPath(value: unknown): void {
  const path = safeRedirectPath(value, '')

  if (path) sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ path, at: Date.now() }))
  else sessionStorage.removeItem(STORAGE_KEY)
}

export function takeReturnPath(): string | null {
  const stored = sessionStorage.getItem(STORAGE_KEY)
  if (!stored) return null

  sessionStorage.removeItem(STORAGE_KEY)

  try {
    const { path, at } = JSON.parse(stored) as { path?: unknown; at?: unknown }
    const isFresh = typeof at === 'number' && Date.now() - at <= MAX_AGE_MS

    return isFresh ? safeRedirectPath(path, '') || null : null
  } catch {
    return null
  }
}
