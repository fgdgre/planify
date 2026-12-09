export interface ZonedRange {
  start: Temporal.ZonedDateTime
  end: Temporal.ZonedDateTime
}

const DAYS_IN_WEEK = 7

/**
 * The range to load for a view: ranges shorter than a week (the day view on
 * phones) grow to the Monday-to-Monday week around them, so search finds the
 * same events as on desktop and swiping between days needs no new fetch.
 */
export function loadRangeFor(range: ZonedRange): ZonedRange {
  const daysShown = range.start.toPlainDate().until(range.end.toPlainDate(), { largestUnit: 'days' }).days + 1
  if (daysShown >= DAYS_IN_WEEK) return range

  const start = range.start.startOfDay().subtract({ days: range.start.dayOfWeek - 1 })
  return { start, end: start.add({ days: DAYS_IN_WEEK }) }
}
