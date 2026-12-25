const MAX_SOURCE_LENGTH = 20_000
const MAX_PLAIN_SOURCE_LENGTH = 200_000
const LIST_INDENT = '   '

const TOKEN_RE = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>|[^<]+|</gi

const INLINE_TAGS: Record<string, string> = {
  strong: 'b',
  b: 'b',
  em: 'i',
  i: 'i',
  u: 'u',
  s: 's',
  del: 's',
  strike: 's',
  code: 'code',
}
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const BLOCKS = new Set([...HEADINGS, 'p', 'div', 'ul', 'ol', 'li', 'blockquote', 'pre'])
const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

type OpenTag = { source: string; tag: string | null; written: boolean }
type OpenList = { ordered: boolean; next: number }

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

const fromCode = (code: number) => (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '')

const decodeEntities = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (match, hex, decimal, name) => {
    if (hex) return fromCode(parseInt(hex, 16))
    if (decimal) return fromCode(Number(decimal))
    return NAMED_ENTITIES[name.toLowerCase()] ?? match
  })

const webAddress = (attributes: string): string | null => {
  const match = /(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attributes)
  if (!match) return null

  try {
    const url = new URL(decodeEntities(match[1] ?? match[2] ?? ''))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

const cutText = (text: string, length: number) => text.slice(0, length).replace(/[\ud800-\udbff]$/, '')

export const stripTags = (html: string): string => html.replace(/<[^<>]+>/g, '')

export function noteToTelegramHtml(html: string | null, maxLength: number, maxSourceLength = MAX_SOURCE_LENGTH): string {
  const source = (html ?? '').slice(0, maxSourceLength)
  const open: OpenTag[] = []
  const lists: OpenList[] = []

  let output = ''
  let length = 0
  let newlines = 0
  let waiting: { text: string; opens?: OpenTag }[] = []
  let endsWithSpace = true

  const isOpen = (tag: string) => open.some((item) => item.tag === tag)

  const openTag = (sourceTag: string, tag: string | null, attributes = '') => {
    const usable = tag && !isOpen(tag) && !isOpen('pre') && !isOpen('code') ? tag : null
    const item: OpenTag = { source: sourceTag, tag: usable, written: false }

    open.push(item)
    if (usable) waiting.push({ text: `<${usable}${attributes}>`, opens: item })
  }

  const closeLast = () => {
    const item = open.pop()!
    if (item.written) output += `</${item.tag}>`
    else waiting = waiting.filter((entry) => entry.opens !== item)
  }

  const closeTag = (sourceTag: string) => {
    const index = open.findLastIndex((item) => item.source === sourceTag)
    while (index !== -1 && open.length > index) closeLast()
  }

  const breakLine = (count: number) => {
    newlines = Math.min(2, count)
  }

  const write = (raw: string): boolean => {
    const keepSpaces = isOpen('pre')
    const collapsed = keepSpaces ? raw : raw.replace(/\s+/g, ' ')
    const text = !keepSpaces && (newlines || endsWithSpace) ? collapsed.trimStart() : collapsed
    if (!text) return true

    const lineBreaks = output ? '\n'.repeat(newlines) : ''
    const marks = waiting.filter((entry) => !entry.opens).reduce((total, entry) => total + entry.text.length, 0)
    const room = maxLength - length - lineBreaks.length - marks

    if (room <= 0) {
      output += '…'
      return false
    }

    output += lineBreaks
    for (const entry of waiting) {
      output += entry.text
      if (entry.opens) entry.opens.written = true
    }

    const shown = text.length > room ? cutText(text, room) : text
    output += escapeHtml(shown)
    length += lineBreaks.length + marks + shown.length
    newlines = 0
    waiting = []
    endsWithSpace = /\s$/.test(shown)

    if (shown.length === text.length) return true

    output += '…'
    return false
  }

  const startItem = () => {
    const list = lists.at(-1)
    const mark = list?.ordered ? `${list.next++}. ` : '• '

    waiting = waiting.filter((entry) => entry.opens)
    waiting.push({ text: `${LIST_INDENT.repeat(Math.max(0, lists.length - 1))}${mark}` })
  }

  const startTag = (tag: string, attributes: string) => {
    if (tag === 'br') return breakLine(newlines + 1)

    if (BLOCKS.has(tag)) breakLine(Math.max(newlines, 1))

    if (tag === 'ul' || tag === 'ol') lists.push({ ordered: tag === 'ol', next: Number(/\bstart="(\d{1,6})"/.exec(attributes)?.[1] ?? 1) })
    else if (tag === 'li') startItem()
    else if (HEADINGS.has(tag)) openTag(tag, 'b')
    else if (tag === 'blockquote' || tag === 'pre') openTag(tag, tag)
    else if (tag === 'a') {
      const url = webAddress(attributes)
      openTag(tag, url && 'a', url ? ` href="${escapeHtml(url).replaceAll('"', '&quot;')}"` : '')
    } else if (INLINE_TAGS[tag]) openTag(tag, INLINE_TAGS[tag])
  }

  const endTag = (tag: string) => {
    closeTag(tag)
    if (tag === 'ul' || tag === 'ol') lists.pop()
    if (BLOCKS.has(tag)) breakLine(tag === 'p' && !lists.length ? newlines + 1 : Math.max(newlines, 1))
  }

  for (const [token, slash, name, attributes] of source.matchAll(TOKEN_RE)) {
    if (token.startsWith('<!--')) continue

    if (!name) {
      if (!write(decodeEntities(token))) break
    } else if (slash) endTag(name.toLowerCase())
    else startTag(name.toLowerCase(), attributes ?? '')
  }

  while (open.length) closeLast()

  return output
}

export function noteToPlainText(html: string | null, maxLength: number): string {
  const text = decodeEntities(stripTags(noteToTelegramHtml(html, Infinity, MAX_PLAIN_SOURCE_LENGTH)))
  return text.length > maxLength ? `${cutText(text, maxLength)}…` : text
}
