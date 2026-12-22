export const LINK_TOKEN_TTL_MINUTES = 15
export const LEAD_MINUTES_OPTIONS = [5, 10, 15, 30, 60] as const
export const DEFAULT_LEAD_MINUTES: LeadMinutes[] = [15]
export const MAX_REMINDERS = 3

export const MESSAGE_DETAILS = ['location', 'meeting', 'organizer', 'notes'] as const
export const DEFAULT_MESSAGE_DETAILS: MessageDetail[] = ['location', 'meeting', 'notes']

export type LeadMinutes = (typeof LEAD_MINUTES_OPTIONS)[number]
export type MessageDetail = (typeof MESSAGE_DETAILS)[number]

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

export function normalizeMessageDetails(value: unknown): MessageDetail[] | null {
  if (!Array.isArray(value) || !value.every((item) => MESSAGE_DETAILS.some((detail) => detail === item))) return null

  return MESSAGE_DETAILS.filter((detail) => value.includes(detail))
}

export function safeEqual(left: string, right: string): boolean {
  if (!left || left.length !== right.length) return false

  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }

  return difference === 0
}
