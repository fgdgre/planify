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

const toMeetingLink = (raw: string): MeetingLink | null => {
  const cleaned = raw.replace(/[.,;:!?]+$/, '')
  let parsed: URL
  try {
    parsed = new URL(cleaned)
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:') return null

  const host = MEETING_HOSTS.find(({ pattern }) => pattern.test(parsed.hostname.toLowerCase()))
  return host ? { url: parsed.toString(), label: host.label } : null
}

export const findMeetingLink = (
  event: { location?: string | null; description?: string | null },
): MeetingLink | null => {
  for (const text of [event.location, event.description]) {
    if (!text) continue
    for (const match of text.matchAll(URL_PATTERN)) {
      const link = toMeetingLink(match[0].replace(/&amp;/g, '&'))
      if (link) return link
    }
  }
  return null
}
