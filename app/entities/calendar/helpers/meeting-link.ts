const MEETING_HOSTS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /(^|\.)meet\.google\.com$/, label: 'Google Meet' },
  { pattern: /(^|\.)zoom\.us$/, label: 'Zoom' },
  { pattern: /(^|\.)teams\.microsoft\.com$/, label: 'Teams' },
  { pattern: /(^|\.)teams\.live\.com$/, label: 'Teams' },
  { pattern: /(^|\.)webex\.com$/, label: 'Webex' },
  { pattern: /(^|\.)whereby\.com$/, label: 'Whereby' },
  { pattern: /(^|\.)meet\.jit\.si$/, label: 'Jitsi' },
]

const URL_PATTERN = /https?:\/\/[^\s"'<>()]+/gi

export interface MeetingLink {
  url: string
  label: string
}

const parseHttpsUrl = (raw: string): URL | null => {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' ? parsed : null
  } catch {
    return null
  }
}

const hostLabel = (url: URL): string | null =>
  MEETING_HOSTS.find(({ pattern }) => pattern.test(url.hostname.toLowerCase()))?.label ?? null

const toMeetingLink = (raw: string): MeetingLink | null => {
  const parsed = parseHttpsUrl(raw.replace(/[.,;:!?]+$/, ''))
  const label = parsed && hostLabel(parsed)
  return parsed && label ? { url: parsed.toString(), label } : null
}

const toStoredMeetingLink = (raw: string): MeetingLink | null => {
  const parsed = parseHttpsUrl(raw.trim())
  return parsed ? { url: parsed.toString(), label: hostLabel(parsed) ?? 'meeting' } : null
}

export const findMeetingLink = (
  event: { meeting_url?: string | null; location?: string | null; description?: string | null },
): MeetingLink | null => {
  const stored = event.meeting_url ? toStoredMeetingLink(event.meeting_url) : null
  if (stored) return stored

  for (const text of [event.location, event.description]) {
    if (!text) continue
    for (const match of text.matchAll(URL_PATTERN)) {
      const link = toMeetingLink(match[0].replace(/&amp;/g, '&'))
      if (link) return link
    }
  }
  return null
}
