const ACCOUNT_CHOOSER_URL = 'https://accounts.google.com/AccountChooser'
const ACCOUNT_AWARE_HOSTS = ['meet.google.com', 'calendar.google.com']
const GOOGLE_HOSTS = ['www.google.com', 'google.com']
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/

const parseHttpsUrl = (raw: string): URL | null => {
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' ? parsed : null
  } catch {
    return null
  }
}

const opensInGoogleAccount = (url: URL): boolean => {
  const host = url.hostname.toLowerCase()
  if (ACCOUNT_AWARE_HOSTS.includes(host)) return true
  return GOOGLE_HOSTS.includes(host) && url.pathname.startsWith('/calendar/')
}

export const withGoogleAccount = (link: string, accountEmail?: string | null): string => {
  const email = accountEmail?.trim()
  if (!email || !EMAIL_PATTERN.test(email)) return link

  const target = parseHttpsUrl(link)
  if (!target || !opensInGoogleAccount(target)) return link

  target.searchParams.set('authuser', email)

  const chooser = new URL(ACCOUNT_CHOOSER_URL)
  chooser.searchParams.set('Email', email)
  chooser.searchParams.set('continue', target.toString())
  return chooser.toString()
}
