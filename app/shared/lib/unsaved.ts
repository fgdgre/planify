import type { RouteLocationNormalized } from 'vue-router'

const isAsking = ref(false)
let settle: ((discard: boolean) => void) | null = null
let quiet = 0

export const useDiscardQuestion = () => {
  const answer = (discard: boolean) => {
    isAsking.value = false
    settle?.(discard)
    settle = null
  }

  const ask = () => {
    answer(false)
    isAsking.value = true

    return new Promise<boolean>((resolve) => {
      settle = resolve
    })
  }

  return { isAsking, ask, answer }
}

export const withoutAsking = async <T>(navigate: () => Promise<T>): Promise<T> => {
  quiet += 1
  try {
    return await navigate()
  } finally {
    quiet -= 1
  }
}

export const useUnsavedGuard = (options: {
  isDirty: () => boolean
  staysOpen: (to: RouteLocationNormalized) => boolean
  onDiscard: () => void
}) => {
  const { ask } = useDiscardQuestion()

  const mayLeave = async () => {
    if (!options.isDirty()) return true
    if (!(await ask())) return false

    options.onDiscard()
    return true
  }

  onScopeDispose(useRouter().beforeEach((to) => (quiet || options.staysOpen(to) ? true : mayLeave())))

  return { mayLeave }
}
