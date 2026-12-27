import type { Pinia } from 'pinia'

const stores = new Set<{ reset?: () => void }>()

export const rememberStores = (pinia: Pinia) => {
  pinia.use(({ store }) => {
    stores.add(store as { reset?: () => void })
  })
}

export const emptyStores = () => {
  for (const store of stores) store.reset?.()
}
