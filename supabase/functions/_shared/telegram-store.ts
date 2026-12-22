import type { createAdminClient } from './google.ts'
import { HttpError } from './http.ts'
import type { BotStore, ChatLink } from './telegram-bot.ts'
import { DEFAULT_LEAD_MINUTES, type LeadMinutes } from './telegram-link.ts'
import type { AgendaEvent } from './telegram-messages.ts'
import type { DueReminder, ReminderStore } from './telegram-remind.ts'

type Admin = ReturnType<typeof createAdminClient>

export type LinkStatus = { linked: boolean; username: string | null; leadMinutes: number[] }

type LinkRow = { user_id: string; lead_minutes: number[] }

const UNIQUE_VIOLATION = '23505'
const MAX_REMINDERS_PER_RUN = 200

const ensure = (error: { message: string } | null) => {
  if (error) throw new HttpError(500, 'db_error', error.message)
}

export async function removeLink(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin.from('telegram_links').delete().eq('user_id', userId)
  ensure(error)
}

export async function readLinkStatus(admin: Admin, userId: string): Promise<LinkStatus> {
  const { data, error } = await admin
    .from('telegram_links')
    .select('chat_id, telegram_username, lead_minutes')
    .eq('user_id', userId)
    .maybeSingle()
  ensure(error)

  return {
    linked: data?.chat_id != null,
    username: data?.chat_id != null ? data.telegram_username ?? null : null,
    leadMinutes: data?.lead_minutes ?? DEFAULT_LEAD_MINUTES,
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

const savedTimeZone = async (admin: Admin, userId: string): Promise<string | null> => {
  const { data, error } = await admin.from('settings').select('preferences').eq('user_id', userId).maybeSingle()
  ensure(error)

  const timeZone = (data?.preferences as { timeZone?: unknown } | null)?.timeZone
  return typeof timeZone === 'string' ? timeZone : null
}

const toChatLink = async (admin: Admin, row: LinkRow | null): Promise<ChatLink | null> =>
  row ? { userId: row.user_id, leadMinutes: row.lead_minutes, timeZone: await savedTimeZone(admin, row.user_id) } : null

export function createBotStore(admin: Admin): BotStore {
  return {
    async findLink(chatId) {
      const { data, error } = await admin
        .from('telegram_links')
        .select('user_id, lead_minutes')
        .eq('chat_id', chatId)
        .maybeSingle()
      ensure(error)

      return toChatLink(admin, data)
    },

    async claimLink(tokenHash, chatId, username) {
      const { data, error } = await admin.rpc('claim_telegram_link', {
        token_hash: tokenHash,
        telegram_chat_id: chatId,
        username,
      })
      ensure(error)

      return toChatLink(admin, (data as LinkRow[] | null)?.[0] ?? null)
    },

    removeLink: (userId) => removeLink(admin, userId),

    async listEvents(userId, from, to) {
      const { data, error } = await admin
        .from('calendar_events')
        .select('id, title, start_at, end_at, all_day')
        .eq('user_id', userId)
        .neq('status', 'cancelled')
        .gte('start_at', from.toISOString())
        .lt('start_at', to.toISOString())
        .order('start_at')
      ensure(error)

      return (data ?? []) as AgendaEvent[]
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
