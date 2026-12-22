import { getRouteAccess } from "@shared/constants/public-routes";
import { ROUTES } from "@shared/constants/routes";
import { takeReturnPath } from "@shared/lib/return-path";
import { useInitApp } from "@features/auth";
import { useUserStore } from "@entities/user";

const ONE_TIME_QUERY_KEYS = ['google_code', 'google_state']

export default defineNuxtRouteMiddleware(async (to) => {
  const access = getRouteAccess(to.path)

  // Marketing pages never need the session: skip init so no Supabase client is created.
  if (access === 'marketing') {
    return
  }

  const userStore = useUserStore()

  const {
    initializeApp
  } = useInitApp()

  if (!userStore.user && !userStore.initPromise) {
    userStore.setInitPromise(initializeApp())
    await userStore.initPromise!
    userStore.setInitPromise(null)
  }

  if (!userStore.user && access === 'app') {
    const query = { ...to.query }
    for (const key of ONE_TIME_QUERY_KEYS) delete query[key]
    const target = useRouter().resolve({ path: to.path, query, hash: to.hash }).fullPath

    return navigateTo({ path: ROUTES.LOGIN, query: { redirectTo: target } })
  }

  if (userStore.user && (to.path === ROUTES.LOGIN || to.path === ROUTES.SIGNUP || to.path === ROUTES.FORGOT_PASSWORD || to.path === ROUTES.CONFIRM)) {
    return navigateTo(ROUTES.HOME)
  }

  if (userStore.user && to.path === ROUTES.HOME) {
    const returnPath = takeReturnPath()
    if (returnPath) return navigateTo(returnPath, { replace: true })
  }
})
