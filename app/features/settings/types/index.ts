import type { ClockFormat } from '@shared/lib/clock'
import type { EventPriority } from '@shared/lib/priority'

export type EventLightColors = {
  main: string
  container: string
  onContainer: string
}

export type EventColorConfig = {
  colorName: string
  lightColors: EventLightColors
}

export type EventsColorsMap = Record<string, EventColorConfig>

export type UserPreferences = {
  eventsColors: EventsColorsMap
  timeZone?: string
  clock?: ClockFormat
  accountNames?: Record<string, string>
  priorities?: Record<string, EventPriority>
}
