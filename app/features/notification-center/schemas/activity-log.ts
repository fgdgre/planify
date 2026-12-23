import { z } from 'zod'

export const activityLogEntrySchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  action: z.string(),
  title: z.string(),
  details: z.string().nullable(),
  entity_id: z.string().uuid().nullable(),
  created_at: z.string(),
  assistant_name: z.string().nullable().default(null),
  restorable_until: z.string().nullable().default(null),
  restored_at: z.string().nullable().default(null),
})

export const activityLogResponseSchema = z.array(activityLogEntrySchema)
