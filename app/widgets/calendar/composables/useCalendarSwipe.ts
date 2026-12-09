import type { MaybeRefOrGetter } from 'vue'
import { navigateCalendar, type NavigationDirection } from '@entities/calendar'

const MIN_DISTANCE = 60
const MAX_SLOPE = 0.6
const ANIMATION_MS = 260

/**
 * Swipe left or right on the calendar body to step to the next or previous
 * page of the current view, like its arrow buttons. Only horizontal swipes
 * count, so vertical scrolling through the hours is untouched, and swipes that
 * start in the header (search, view picker) are ignored.
 */
export function useCalendarSwipe(target: MaybeRefOrGetter<HTMLElement | null | undefined>, calendarApp: unknown) {
  let startedInHeader = false

  const { lengthX, lengthY } = useSwipe(target, {
    passive: true,
    threshold: MIN_DISTANCE,
    onSwipeStart(event) {
      startedInHeader = event.target instanceof Element && !!event.target.closest('.sx__calendar-header')
    },
    onSwipeEnd(event, direction) {
      if (startedInHeader || (direction !== 'left' && direction !== 'right')) return
      if (Math.abs(lengthY.value) > Math.abs(lengthX.value) * MAX_SLOPE) return

      const navigation: NavigationDirection = direction === 'left' ? 'forwards' : 'backwards'
      navigateCalendar(calendarApp, navigation)
      animate(toValue(target), navigation)
    },
  })
}

function animate(element: HTMLElement | null | undefined, direction: NavigationDirection) {
  if (!element) return
  const className = direction === 'forwards' ? 'is-swiped-forwards' : 'is-swiped-backwards'
  element.classList.remove('is-swiped-forwards', 'is-swiped-backwards')
  void element.offsetWidth
  element.classList.add(className)
  setTimeout(() => element.classList.remove(className), ANIMATION_MS)
}
