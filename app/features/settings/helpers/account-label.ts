import type { UserPreferences } from '../types'

const DEFAULT_COLOR_NAMES = ['red', 'green', 'blue', 'gray']

export const accountLabel = (preferences: UserPreferences | null, accountId: string) => {
  const label = preferences?.eventsColors[accountId]?.colorName.trim()
  return label && !DEFAULT_COLOR_NAMES.includes(label.toLowerCase()) ? label : null
}
