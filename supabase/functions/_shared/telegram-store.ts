import type { createAdminClient } from './google.ts'
import { HttpError } from './http.ts'
import type { BotStore, ChatLink } from './telegram-bot.ts'
import {
  DEFAULT_LEAD_MINUTES,
  DEFAULT_MESSAGE_DETAILS,
  DEFAULT_NOTIFICATION_TYPES,
  type LeadMinutes,
  type MessageDetail,
  type NotificationType,
} from './telegram-link.ts'
import type { AgendaEvent } from './telegram-messages.ts'
import type { DueNotification, NotificationStore } from './telegram-notify.ts'
import type { DueReminder, ReminderStore } from './telegram-remind.ts'

type Admin = ReturnType<typeof createAdminClient>

export type LinkStatus = {
  linked: boolean
  username: string | null
  leadMinutes: number[]
  messageDetails: string[]
  notificationTypes: string[]
}

const UNIQUE_VIOLATION = '23505'
const MAX_REMINDERS_PER_RUN = 200
const MAX_NOTIFICATIONS_PER_RUN = 500

const ensure = (error: { message: string } | null) => {
  if (error) throw new HttpError(500, 'db_error', error.message)
}

export async function removeLink(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin
    .from('telegram_links')
    .update({ chat_id: null, telegram_username: null, linked_at: null, link_token_hash: null, link_token_expires_at: null })
    .eq('user_id', userId)
  ensure(error)
}

export async function readLinkStatus(admin: Admin, userId: string): Promise<LinkStatus> {
  const { data, error } = await admin
    .from('telegram_links')
    .select('chat_id, telegram_username, lead_minutes, message_details, notification_types')
    .eq('user_id', userId)
    .maybeSingle()
  ensure(error)

  return {
    linked: data?.chat_id != null,
    username: data?.chat_id != null ? data.telegram_username ?? null : null,
    leadMinutes: data?.lead_minutes ?? DEFAULT_LEAD_MINUTES,
    messageDetails: data?.message_details ?? DEFAULT_MESSAGE_DETAILS,
    notificationTypes: data?.notification_types ?? DEFAULT_NOTIFICATION_TYPES,
  }
}

export async function saveLinkToken(admin: Admin, userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
  const { error } = await admin
    .from('telegram_links')
    .upsert({ user_id: userId, link_token_hash: tokenHash, link_token_expires_at: expiresAt.toISOString() }, { onConflict: 'user_id' })
  ensure(error)
}

export async function saveLeadMinutes(admin: Admin, userId: string, leadMinutes: LeadMinutes[]): Promise<void> {
  const { error } = await admin
    .from('telegram_links')
    .upsert({ user_id: userId, lead_minutes: leadMinutes }, { onConflict: 'user_id' })
  ensure(error)
}

export async function saveMessageDetails(admin: Admin, userId: string, details: MessageDetail[]): Promise<void> {
  const { error } = await admin
    .from('telegram_links')
    .upsert({ user_id: userId, message_details: details }, { onConflict: 'user_id' })
  ensure(error)
}

export async function saveNotificationTypes(admin: Admin, userId: string, types: NotificationType[]): Promise<void> {
  const { error } = await admin
    .from('telegram_links')
    .upsert({ user_id: userId, notification_types: types }, { onConflict: 'user_id' })
  ensure(error)
}

const savedTimeZone = async (admin: Admin, userId: string): Promise<string | null> => {
  const { data, error } = await admin.from('settings').select('preferences').eq('user_id', userId).maybeSingle()
  ensure(error)

  const timeZone = (data?.preferences as { timeZone?: unknown } | null)?.timeZone
  return typeof timeZone === 'string' ? timeZone : null
}

const noteTitlesByEvent = async (admin: Admin, userId: string, eventIds: string[]): Promise<Map<string, string[]>> => {
  const titles = new Map<string, string[]>()
  if (!eventIds.length) return titles

  const { data, error } = await admin
    .from('note_events')
    .select('calendar_event_id, notes(title)')
    .eq('user_id', userId)
    .in('calendar_event_id', eventIds)
    .order('created_at')
  ensure(error)

  for (const link of (data ?? []) as unknown as { calendar_event_id: string; notes: { title: string | null } | null }[]) {
    const title = link.notes?.title?.trim()
    if (title) titles.set(link.calendar_event_id, [...(titles.get(link.calendar_event_id) ?? []), title])
  }

  return titles
}

export function createBotStore(admin: Admin): BotStore {
  return {
    async findLink(chatId) {
      const { data, error } = await admin
        .from('telegram_links')
        .select('user_id, lead_minutes, message_details, notification_types')
        .eq('chat_id', chatId)
        .maybeSingle()
      ensure(error)
      if (!data) return null

      return {
        userId: data.user_id,
        leadMinutes: data.lead_minutes,
        messageDetails: data.message_details,
        notificationTypes: data.notification_types,
        timeZone: await savedTimeZone(admin, data.user_id),
      }
    },

    async claimLink(tokenHash, chatId, username) {
      const { data, error } = await admin.rpc('claim_telegram_link', {
        token_hash: tokenHash,
        telegram_chat_id: chatId,
        username,
      })
      ensure(error)

      const row = (data as { lead_minutes: number[] }[] | null)?.[0]
      return row ? { leadMinutes: row.lead_minutes } : null
    },

    removeLink: (userId) => removeLink(admin, userId),

    async listEvents(userId, from, to) {
      const { data, error } = await admin
        .from('calendar_events')
        .select('id, title, start_at, end_at, all_day, location, meeting_url, organizer_name, organizer_email, creator_email')
        .eq('user_id', userId)
        .neq('status', 'cancelled')
        .or('response_status.is.null,response_status.neq.declined')
        .gte('end_at', from.toISOString())
        .lt('start_at', to.toISOString())
        .order('start_at')
      ensure(error)

      const rows = data ?? []
      const notes = await noteTitlesByEvent(admin, userId, rows.map((row) => row.id))

      return rows.map(({ organizer_name: name, organizer_email: email, creator_email: creator, ...event }): AgendaEvent => ({
        ...event,
        organizer: name?.trim() || email || creator,
        notes: notes.get(event.id) ?? [],
      }))
    },
  }
}

export function createReminderStore(admin: Admin): ReminderStore {
  return {
    async due() {
      const { data, error } = await admin.rpc('due_event_reminders', { max_rows: MAX_REMINDERS_PER_RUN })
      ensure(error)

      return (data ?? []) as DueReminder[]
    },

    async record(reminder) {
      const { error } = await admin.from('notifications').insert({
        user_id: reminder.user_id,
        type: 'event_reminder',
        source: 'telegram',
        title: reminder.title?.trim() || 'Untitled event',
        description: 'Sent to Telegram',
        calendar_event_id: reminder.event_id,
        event_start_at: reminder.start_at,
        reminder_lead_minutes: reminder.lead_minutes,
      })

      if (error && error.code !== UNIQUE_VIOLATION) ensure(error)
    },

    removeLink: (userId) => removeLink(admin, userId),
  }
}

export function createNotificationStore(admin: Admin): NotificationStore {
  return {
    async due() {
      const { data, error } = await admin.rpc('due_telegram_notifications', { max_rows: MAX_NOTIFICATIONS_PER_RUN })
      ensure(error)

      return (data ?? []) as DueNotification[]
    },

    async record(notificationIds) {
      const { error } = await admin
        .from('telegram_deliveries')
        .upsert(notificationIds.map((id) => ({ notification_id: id })), { onConflict: 'notification_id', ignoreDuplicates: true })
      ensure(error)
    },

    removeLink: (userId) => removeLink(admin, userId),
  }
}
