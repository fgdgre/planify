import DOMPurify from 'dompurify'

const ALLOWED_ATTR = ['href']
const ALLOWED_URI_REGEXP = /^(?:https?|mailto|tel):/i
const LINK_REL = 'noopener noreferrer nofollow'

let linkHookInstalled = false

function installLinkHook() {
  if (linkHookInstalled) return
  linkHookInstalled = true

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName !== 'A') return

    if (!node.hasAttribute('href')) {
      node.removeAttribute('target')
      node.removeAttribute('rel')
      return
    }

    node.setAttribute('target', '_blank')
    node.setAttribute('rel', LINK_REL)
  })
}

export function sanitizeHtml(html: string, allowedTags: string[]): string {
  installLinkHook()

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: allowedTags,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP,
  })
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false

  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}
