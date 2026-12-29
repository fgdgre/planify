import { z } from 'zod'
import { CLOCK_FORMATS } from '@shared/lib/clock'
import { isValidTimeZone } from '@shared/lib/time-zone'
import { PRIORITIES } from '@shared/lib/priority'
import { ACCOUNT_NAME_MAX_LENGTH } from '../constants/account-names'

export const eventLightColorsSchema = z.object({
  main: z.string(),
  container: z.string(),
  onContainer: z.string(),
})

export const eventColorConfigSchema = z.object({
  colorName: z.string(),
  lightColors: eventLightColorsSchema,
})

export const userPreferencesSchema = z.object({
  eventsColors: z.record(z.string(), eventColorConfigSchema),
  timeZone: z.string().refine(isValidTimeZone).optional().catch(undefined),
  clock: z.enum(CLOCK_FORMATS).optional().catch(undefined),
  accountNames: z.record(z.string(), z.string().max(ACCOUNT_NAME_MAX_LENGTH)).optional().catch(undefined),
  priorities: z.record(z.string(), z.enum(PRIORITIES)).optional().catch(undefined),
})

export type UserPreferences = z.infer<typeof userPreferencesSchema>
