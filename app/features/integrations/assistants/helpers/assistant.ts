import { ASSISTANT_NAME_MAX_LENGTH, KNOWN_ASSISTANT_HOSTS, UNNAMED_ASSISTANT } from '../constants'

const LOCAL_HOSTS = ['localhost', '127.0.0.1']

const parseUrl = (value: string): URL | null => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

const isLocal = (url: URL) => LOCAL_HOSTS.includes(url.hostname)

export const assistantName = (name: string | null | undefined) =>
  name?.trim().slice(0, ASSISTANT_NAME_MAX_LENGTH) || UNNAMED_ASSISTANT

export const isSafeReturnUrl = (value: string): boolean => {
  const url = parseUrl(value)
  return Boolean(url && (url.protocol === 'https:' || (url.protocol === 'http:' && isLocal(url))))
}

export const describeReturnAddress = (value: string): { returnsTo: string; isKnownAddress: boolean } => {
  const url = parseUrl(value)
  if (!url) return { returnsTo: 'an unknown address', isKnownAddress: false }
  if (isLocal(url)) return { returnsTo: 'an app on this computer', isKnownAddress: true }

  return { returnsTo: url.host, isKnownAddress: KNOWN_ASSISTANT_HOSTS.includes(url.host) }
}
