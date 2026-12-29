export const LINK_TOKEN_TTL_MINUTES = 15
export const LEAD_MINUTES_OPTIONS = [1, 5, 10, 15, 30, 60] as const
export const DEFAULT_LEAD_MINUTES: LeadMinutes[] = [15]
export const MAX_REMINDERS = 3

export const MESSAGE_DETAILS = ['account_name', 'account_email', 'location', 'meeting', 'organizer', 'notes'] as const
export const DEFAULT_MESSAGE_DETAILS: MessageDetail[] = ['account_name', 'account_email', 'location', 'meeting', 'notes']

export const NOTIFICATION_TYPES = [
  'event_created',
  'event_invited',
  'event_moved',
  'event_cancelled',
  'event_deleted',
  'event_conflict',
  'account_connected',
  'account_disconnected',
  'account_reconnect',
  'preferences_updated',
] as const
export const DEFAULT_NOTIFICATION_TYPES: NotificationType[] = ['event_created', 'event_invited', 'event_moved', 'event_cancelled', 'event_conflict', 'account_reconnect']

export type LeadMinutes = (typeof LEAD_MINUTES_OPTIONS)[number]
export type MessageDetail = (typeof MESSAGE_DETAILS)[number]
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

const LINK_TOKEN_BYTES = 32
const LINK_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

export function createLinkToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(LINK_TOKEN_BYTES)))
}

export function isLinkToken(value: unknown): value is string {
  return typeof value === 'string' && LINK_TOKEN_RE.test(value)
}

export async function hashLinkToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function linkTokenExpiry(now: Date): Date {
  return new Date(now.getTime() + LINK_TOKEN_TTL_MINUTES * 60_000)
}

export function buildDeepLink(botUsername: string, token: string): string {
  return `https://t.me/${botUsername}?start=${token}`
}

const isLeadMinutes = (value: unknown): value is LeadMinutes => LEAD_MINUTES_OPTIONS.some((option) => option === value)

export function normalizeLeadMinutes(value: unknown): LeadMinutes[] | null {
  if (!Array.isArray(value) || !value.every(isLeadMinutes)) return null

  const unique = [...new Set(value)].sort((left, right) => right - left)

  return unique.length >= 1 && unique.length <= MAX_REMINDERS ? unique : null
}

const pickOffered = <T extends string>(offered: readonly T[], value: unknown): T[] | null => {
  if (!Array.isArray(value) || !value.every((item) => offered.some((option) => option === item))) return null

  return offered.filter((option) => value.includes(option))
}

export const normalizeMessageDetails = (value: unknown): MessageDetail[] | null => pickOffered(MESSAGE_DETAILS, value)

export const normalizeNotificationTypes = (value: unknown): NotificationType[] | null => pickOffered(NOTIFICATION_TYPES, value)

export function safeEqual(left: string, right: string): boolean {
  if (!left || left.length !== right.length) return false

  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }

  return difference === 0
}
