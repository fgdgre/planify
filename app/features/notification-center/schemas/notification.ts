import { z } from 'zod'

export const notificationSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  type: z.string(),
  source: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  author_name: z.string().nullable(),
  author_email: z.string().nullable(),
  calendar_event_id: z.string().uuid().nullable(),
  event_start_at: z.string().nullable(),
  read_at: z.string().nullable(),
  created_at: z.string(),
  recurring_event_id: z.string().nullable().default(null),
  recurrence_rule: z.string().nullable().default(null),
  occurrence_count: z.number().int().nullable().default(null),
  reminder_lead_minutes: z.number().int().nullable().default(null),
  all_day: z.boolean().default(false),
  previous_start_at: z.string().nullable().default(null),
  priority: z.string().nullable().default(null),
  conflict: z.string().nullable().default(null),
})

export const notificationsResponseSchema = z.array(notificationSchema)

export type NotificationSchema = z.infer<typeof notificationSchema>
