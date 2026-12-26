import { posix } from 'node:path'
import { coveredFiles } from './texts.mjs'

const TESTS = /^(tests\/|.*\.(test|spec)\.ts$)/

export const partOf = (path) => {
  const slice = /^app\/(features|entities|widgets)\/([\w-]+)\//.exec(path)
  if (slice) return `${slice[1]}/${slice[2]}`
  const page = /^app\/pages\/(.+)\.vue$/.exec(path)
  if (page) return `page:${page[1]}`
  const shared = /^supabase\/functions\/_shared\/([\w-]+)/.exec(path)
  if (shared) return `shared:${shared[1]}`
  const fn = /^supabase\/functions\/([\w-]+)\//.exec(path)
  if (fn) return `function:${fn[1]}`
  return null
}

const importsOf = (content) => [...content.matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)].map(([, target]) => target)

const readSql = (files, add) => {
  const sql = [...files.keys()]
    .filter((path) => /^supabase\/(snapshots|migrations)\/.*\.sql$/.test(path))
    .sort((one, two) => Number(one.includes('/migrations/')) - Number(two.includes('/migrations/')) || one.localeCompare(two))
    .map((path) => files.get(path).replaceAll('"', ''))
    .join('\n')
  const tables = new Set([...sql.matchAll(/create table (?:if not exists )?(?:public|private)\.(\w+)/gi)].map(([, name]) => name))
  const bodies = new Map(
    [...sql.matchAll(/create (?:or replace )?function (?:public|private)\.(\w+)([\s\S]*?)\$\$([\s\S]*?)\$\$/gi)].map(([, name, , body]) => [name, body]),
  )

  for (const [name, body] of bodies) {
    for (const table of tables) if (new RegExp(`\\b(public|private)\\.${table}\\b`).test(body)) add(`db:${name}`, 'uses', `table:${table}`)
    for (const other of bodies.keys()) if (other !== name && new RegExp(`\\b(public|private)\\.${other}\\(`).test(body)) add(`db:${name}`, 'calls', `db:${other}`)
  }
  for (const line of sql.split(/;\s*\n/)) {
    const policy = /create policy\s+(.+?)\s+on\s+(?:public|private)\.(\w+)/is.exec(line)
    if (policy) add(`table:${policy[2]}`, 'guarded by', `rule:${policy[1]}`)
    const trigger = /create (?:or replace )?trigger\s+(\w+)[\s\S]*?\bon\s+(?:public|private)\.(\w+)[\s\S]*?function\s+(?:\w+\.)?(\w+)/i.exec(line)
    if (trigger) {
      add(`table:${trigger[2]}`, 'starts', `trigger:${trigger[1]}`)
      add(`trigger:${trigger[1]}`, 'calls', `db:${trigger[3]}`)
    }
  }

  return tables
}

export const readRelations = (files) => {
  const found = new Map()
  const add = (from, how, to) => {
    if (from && to && from !== to) found.set(`${from}|${how}|${to}`, { from, how, to })
  }

  const tables = readSql(files, add)
  const names = new Map([...(files.get('app/shared/constants/api.ts') ?? '').matchAll(/(\w+): '([a-z_-]+)'/g)].map(([, key, value]) => [key, value]))
  const uses = new Map()

  for (const [path, content] of files) {
    if (!/\.(vue|ts)$/.test(path) || path.endsWith('types/database.ts')) continue

    const part = partOf(path)
    const isTest = TESTS.test(path)
    const targets = importsOf(content).map((target) => {
      const slice = /^(?:[~@]\/|@)(features|entities|widgets)\/([\w-]+)/.exec(target)
      if (slice) return `${slice[1]}/${slice[2]}`
      return target.startsWith('.') ? partOf(posix.normalize(posix.join(posix.dirname(path), target))) : null
    })

    if (isTest) {
      const test = `test:${path.split('/').at(-1).replace(/\.(test|spec)\.ts$/, '')}`
      for (const target of targets) add(target, 'tested by', test)
      continue
    }
    if (!part) continue

    for (const target of targets) add(part, 'imports', target)
    const touched = new Set([...content.matchAll(/\.from\(\s*['"](\w+)['"]/g)].map(([, name]) => name).filter((name) => tables.has(name)))
    for (const [, key] of content.matchAll(/API\.TABLES\.(\w+)/g)) if (names.has(key)) touched.add(names.get(key))
    for (const table of touched) add(part, 'uses', `table:${table}`)
    uses.set(part, new Set([...(uses.get(part) ?? []), ...touched]))
    for (const [, key] of content.matchAll(/API\.FUNCTIONS\.(\w+)/g)) if (names.has(key)) add(part, 'calls', `function:${names.get(key)}`)
    for (const [, key] of content.matchAll(/API\.RPC\.(\w+)/g)) if (names.has(key)) add(part, 'calls', `db:${names.get(key)}`)
    for (const [, name] of content.matchAll(/\.rpc\(\s*['"](\w+)['"]/g)) add(part, 'calls', `db:${name}`)
  }

  const imports = [...found.values()].filter(({ how }) => how === 'imports')
  for (const start of [...uses.keys()].filter((part) => part.startsWith('function:'))) {
    const seen = new Set([start])
    for (const part of seen) {
      for (const table of uses.get(part) ?? []) add(start, 'uses', `table:${table}`)
      for (const { from, to } of imports) if (from === part && to.startsWith('shared:')) seen.add(to)
    }
  }

  return [...found.values()].sort((one, two) => `${one.from}${one.how}${one.to}`.localeCompare(`${two.from}${two.how}${two.to}`))
}

export const partsOf = (text, files) => {
  const parts = coveredFiles(text, files).flatMap((path) => {
    if (/^supabase\/migrations\//.test(path)) return [`migration:${path.split('/').at(-1).replace('.sql', '')}`]
    if (TESTS.test(path)) return [`test:${path.split('/').at(-1).replace(/\.(test|spec)\.ts$/, '')}`]
    return partOf(path) ?? []
  })

  return [...new Set(parts)]
}

export const relatedTo = (name, texts, relations, files) => {
  const text = texts.find(({ id }) => id === name)
  const lines = []

  if (text) {
    lines.push(...text.relates.map((id) => `relates to: ${id}`))
    lines.push(...texts.filter(({ relates }) => relates.includes(name)).map(({ id }) => `mentioned in: ${id}`))
    lines.push(...partsOf(text, files).map((part) => `explains: ${part}`))
    lines.push(...text.sources.map((number) => `source: PR ${number}`))
  } else {
    lines.push(...texts.filter((item) => partsOf(item, files).includes(name)).map(({ id }) => `explained in: ${id}`))
    lines.push(...relations.filter(({ from }) => from === name).map(({ how, to }) => `${how}: ${to}`))
    lines.push(...relations.filter(({ to }) => to === name).map(({ from, how }) => `${from}: ${how} this`))
  }

  return [...new Set(lines)]
}
