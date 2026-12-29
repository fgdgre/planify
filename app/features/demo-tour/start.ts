import { watch } from 'vue'
import { preloadRouteComponents } from '#app'
import type { Router } from 'vue-router'
import { withoutAsking } from '@shared/lib/unsaved'
import { calendarControls, calendarSearchControls, eventSidebarControls, useCalendarFiltersStore, useCalendarStore } from '@entities/calendar'
import { useGoogleCalendarStore } from '@entities/google-account'
import { DEMO_ACCOUNTS, getTourTarget, resolveAppPath, type DemoAccount } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { createTourDirector } from './director'
import { getLandingWindow, sendToLanding } from './landing-window'
import { mountTourOverlay } from './overlay'

/**
 * Events that can only come from a visitor (`isTrusted` cannot be faked by a script).
 * Not `wheel`: scrolling the landing page with the cursor over the frame must not stop the tour.
 */
const VISITOR_EVENTS = ['pointerdown', 'keydown'] as const

const TOUR_ACCOUNT: DemoAccount = 'studio.io'

/**
 * Wires the tour director to the real app and to the landing page that frames
 * it: message listener (accepted only from `window.parent`) and visitor-input
 * detection. Does nothing when the demo is opened on its own.
 */
export function startDemoDirector(router: Router): void {
  const landing = getLandingWindow()
  if (!landing) return

  const calendarStore = useCalendarStore()
  const filtersStore = useCalendarFiltersStore()
  const googleStore = useGoogleCalendarStore()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const visuals = mountTourOverlay(reducedMotion)

  const accountId = (name: DemoAccount) => googleStore.accounts.find(({ email }) => email.endsWith(`@${name}`))?.id
  const showAccount = (name: DemoAccount, visible: boolean) => {
    const id = accountId(name)
    if (id) filtersStore.setSourceVisible(id, visible)
  }

  const director = createTourDirector({
    onTakeControl: visuals.hide,
    onAccount: showAccount,
    send: (message) => sendToLanding(landing, message),
    createEnv: (signal) => ({
      navigate: (location) => withoutAsking(() => router.push(location)),
      currentPath: () => router.currentRoute.value.path,
      calendar: () => calendarControls.value,
      eventSidebar: () => eventSidebarControls.value,
      events: () => calendarStore.events,
      viewRange: () => calendarStore.viewRange,
      searchBox: () => calendarSearchControls.value,
      showAccount: (visible) => showAccount(TOUR_ACCOUNT, visible),
      target: getTourTarget,
      visuals,
      now: () => new Date(),
      reducedMotion,
      signal,
    }),
  })

  window.addEventListener('message', (event) => {
    if (event.source !== landing) return
    director.handleLandingMessage(event.data)
  })

  for (const type of VISITOR_EVENTS) {
    window.addEventListener(type, (event) => {
      if (event.isTrusted) director.takeControlFromTour()
    }, { capture: true, passive: true })
  }

  // The dashboard is the tour's last stop: fetch its chunk now so the switch is instant.
  void preloadRouteComponents(resolveAppPath(ROUTES.HOME))

  director.reportReady()

  watch(
    () => DEMO_ACCOUNTS.filter((name) => filtersStore.hiddenSources.includes(accountId(name) ?? '')),
    (hidden) => sendToLanding(landing, { type: 'accounts', hidden }),
  )
}
