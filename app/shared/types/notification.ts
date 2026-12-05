import type { Database } from '@shared/api/supabase/types/database'

type Tables = Database['public']['Tables']

export type AppNotification = Tables['notifications']['Row']
export type NotificationPreferences = Tables['notification_preferences']['Row']
export type ActivityLogEntry = Tables['activity_log']['Row']
