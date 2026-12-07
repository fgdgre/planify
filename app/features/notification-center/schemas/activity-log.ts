import { z } from 'zod'

export const activityLogEntrySchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  action: z.string(),
  title: z.string(),
  details: z.string().nullable(),
  entity_id: z.string().uuid().nullable(),
  created_at: z.string(),
})

export const activityLogResponseSchema = z.array(activityLogEntrySchema)
