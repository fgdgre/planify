interface CalendarView {
  name: string
  backwardForwardFn: (date: Temporal.PlainDate, units: number) => Temporal.PlainDate
  backwardForwardUnits: number
}

/** The slice of Schedule-X's internal state used to switch views and dates. */
interface CalendarInternals {
  calendarState?: {
    setView?: (view: string, date: Temporal.PlainDate) => void
    view?: { value: string }
  }
  datePickerState?: { selectedDate?: { value: Temporal.PlainDate } }
  config?: { views?: { value: CalendarView[] } }
}

export type NavigationDirection = 'forwards' | 'backwards'

/**
 * Schedule-X 3.7 has no public calls for switching views or dates without the
 * extra calendar-controls plugin, so these go through the app's internal state.
 * They throw when that state is missing (a Schedule-X upgrade changed it) so
 * callers fail loudly instead of silently doing nothing.
 */
function internalsOf(calendarApp: unknown): CalendarInternals {
  const internals = (calendarApp as { $app?: CalendarInternals }).$app
  if (!internals) throw new Error('Calendar internals are unavailable (Schedule-X internals changed)')
  return internals
}

function selectedDateOf(internals: CalendarInternals) {
  const selectedDate = internals.datePickerState?.selectedDate
  if (!selectedDate) throw new Error('Calendar date control is unavailable (Schedule-X internals changed)')
  return selectedDate
}

/** Switches the calendar to the week view around `date`. */
export function showWeekView(calendarApp: unknown, date: Temporal.PlainDate): void {
  const state = internalsOf(calendarApp).calendarState

  if (typeof state?.setView !== 'function') {
    throw new Error('Calendar view control is unavailable (Schedule-X internals changed)')
  }

  state.setView('week', date)
}

/** Moves the calendar to `date`, keeping the current view. */
export function showDate(calendarApp: unknown, date: Temporal.PlainDate): void {
  selectedDateOf(internalsOf(calendarApp)).value = date
}

/** Steps one page forwards or backwards in the current view, like its arrow buttons. */
export function navigateCalendar(calendarApp: unknown, direction: NavigationDirection): void {
  const internals = internalsOf(calendarApp)
  const selectedDate = selectedDateOf(internals)
  const viewName = internals.calendarState?.view?.value
  const view = internals.config?.views?.value.find((candidate) => candidate.name === viewName)
  if (!view) return

  const units = direction === 'forwards' ? view.backwardForwardUnits : -view.backwardForwardUnits
  selectedDate.value = view.backwardForwardFn(selectedDate.value, units)
}
