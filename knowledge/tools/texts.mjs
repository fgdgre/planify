import { createHash } from 'node:crypto'

const KINDS = ['product', 'feature', 'decision', 'guard', 'term']
const STATES = ['draft', 'current', 'replaced']
const LISTS = ['words', 'covers', 'relates', 'sources']

const readField = (raw) =>
  raw.startsWith('[')
    ? raw.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean)
    : raw.trim()

const readSections = (body) => {
  const sections = [{ heading: '', text: '' }]

  for (const line of body.split('\n')) {
    if (line.startsWith('## ')) sections.push({ heading: line.slice(3).trim(), text: '' })
    else sections.at(-1).text += `${line}\n`
  }

  return sections.map(({ heading, text }) => ({ heading, text: text.trim() })).filter(({ text }) => text)
}

export const idOf = (path) => path.replace(/^areas\//, '').replace(/\.md$/, '').replaceAll('/', '.')

export const parseText = (path, content) => {
  const [, head = '', body = content] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(content.replaceAll('\r\n', '\n')) ?? []
  const fields = Object.fromEntries(
    head.split('\n').map((line) => /^(\w+):\s*(.*)$/.exec(line)).filter(Boolean).map(([, name, value]) => [name, readField(value)]),
  )
  const id = idOf(path)

  return {
    kind: '',
    state: '',
    title: '',
    checked: '',
    ...Object.fromEntries(LISTS.map((name) => [name, []])),
    ...fields,
    id,
    path,
    area: id.split('.')[0],
    body: body.trim(),
    sections: readSections(body),
  }
}

export const matchesGlob = (path, pattern) => {
  const source = pattern
    .split(/(\*\*|\*)/)
    .map((part) => (part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')))
    .join('')

  return new RegExp(`^${source}$`).test(path)
}

export const coveredFiles = (text, files) =>
  [...files.keys()].filter((path) => text.covers.some((pattern) => matchesGlob(path, pattern))).sort()

export const fingerprintOf = (text, files) => {
  const hash = createHash('sha256')
  for (const path of coveredFiles(text, files)) hash.update(`${path}\n${createHash('sha256').update(files.get(path)).digest('hex')}\n`)

  return hash.digest('hex').slice(0, 12)
}

export const stateOf = (text, files) =>
  text.state === 'current' && text.checked !== fingerprintOf(text, files) ? 'needs_check' : text.state

export const findProblems = (texts, files) => {
  const ids = new Set(texts.map(({ id }) => id))

  return texts.flatMap((text) => {
    const problems = []
    if (!text.title) problems.push('no title')
    if (!KINDS.includes(text.kind)) problems.push(`unknown kind "${text.kind}"`)
    if (!STATES.includes(text.state)) problems.push(`unknown state "${text.state}"`)
    for (const pattern of text.covers) {
      if (![...files.keys()].some((path) => matchesGlob(path, pattern))) problems.push(`nothing matches "${pattern}"`)
    }
    for (const id of text.relates) {
      if (!ids.has(id)) problems.push(`relates to "${id}", which does not exist`)
    }
    if (text.state === 'current' && !text.checked) problems.push(`is current, but nobody confirmed it (pnpm kb confirm ${text.id})`)

    return problems.map((problem) => `${text.id}: ${problem}`)
  })
}
