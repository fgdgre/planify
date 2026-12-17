import { deviceTimeZone, isValidTimeZone } from '@shared/lib/time-zone'
import type { UserPreferences } from '../types'

export const resolveTimeZone = (preferences: Partial<Pick<UserPreferences, 'timeZone'>> | null | undefined): string => {
  const saved = preferences?.timeZone
  return isValidTimeZone(saved) ? saved : deviceTimeZone()
}
