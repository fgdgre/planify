import { getSafeStorage } from './safe-storage'

const DRAFTS = /^planify:[a-z-]*drafts(:|$)/

export const draftsKey = (name: string, userId: string | undefined) => `planify:${name}-drafts:${userId ?? 'nobody'}`

export const clearDrafts = () => {
  const storage = getSafeStorage()
  if (!storage) return

  for (const key of Object.keys(storage)) if (DRAFTS.test(key)) storage.removeItem(key)
}
