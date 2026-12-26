import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readRelations, relatedTo } from './tools/relations.mjs'
import { createSearch } from './tools/search.mjs'
import { buildSite } from './tools/site.mjs'
import { findProblems, fingerprintOf, parseText, stateOf } from './tools/texts.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FOLDER = 'knowledge/'
const CODE = /^(app|supabase|scripts|tests|public|\.github)\/.*\.(vue|ts|mjs|sql|sh|yml|css)$|^\.husky\/|^(public\/_headers|(nuxt|vitest|playwright)\.config\.ts|package\.json|\.github\/CODEOWNERS)$/

export const readFiles = () => {
  const paths = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }).split('\n')
  const files = new Map()

  for (const path of new Set(paths.filter((item) => CODE.test(item)))) {
    try {
      files.set(path, readFileSync(join(ROOT, path), 'utf8'))
    } catch {
      continue
    }
  }
  return files
}

export const readTexts = () => {
  const paths = execFileSync('git', ['ls-files', '-co', '--exclude-standard', `${FOLDER}*.md`], { cwd: ROOT, encoding: 'utf8' }).split('\n')

  return [...new Set(paths)]
    .filter((path) => path && path !== `${FOLDER}README.md`)
    .sort()
    .map((path) => parseText(path.slice(FOLDER.length), readFileSync(join(ROOT, path), 'utf8')))
}

const NOTICE = {
  draft: 'draft: nobody confirmed it yet',
  current: 'current',
  needs_check: 'needs check: the code changed after it was confirmed',
  replaced: 'replaced: see what it relates to',
}

const sourceOf = ({ path, sources }) => [`${FOLDER}${path}`, ...sources.map((number) => `PR ${number}`)].join(', ')

const commands = {
  find(query, { texts, files }) {
    const found = createSearch(texts)(query)
    const clear = found.filter(({ isClear }) => isClear)
    if (!clear.length) {
      const closest = found.map(({ id }) => id)
      const rest = texts.filter(({ id }) => !closest.includes(id))
      const name = ({ id, title }) => `- ${id}: ${title}`

      return [
        found.length ? 'Not sure. No text clearly answers this. The closest ones:' : 'Not found with these words.',
        ...found.map((section) => name(texts.find(({ id }) => id === section.id))),
        found.length ? 'The other texts:' : 'All texts:',
        ...rest.map(name),
        'Read the one whose title fits with "pnpm kb read <name>". If none fits, there is no answer here: read the code and do not guess.',
      ].join('\n')
    }

    return clear
      .map(({ id, heading, text }) => {
        const item = texts.find((candidate) => candidate.id === id)
        return `# ${id}: ${item.title}${heading ? ` / ${heading}` : ''}\n[${NOTICE[stateOf(item, files)]}] ${sourceOf(item)}\n${text}`
      })
      .join('\n\n')
  },

  read(id, { texts, files }) {
    const text = texts.find((item) => item.id === id)
    if (!text) return `No text "${id}". Find one with: pnpm kb find <words>`

    return `# ${text.title}\n[${NOTICE[stateOf(text, files)]}] ${sourceOf(text)}\n\n${text.body}`
  },

  related(name, { texts, files }) {
    const lines = relatedTo(name, texts, readRelations(files), files)
    return lines.length ? lines.join('\n') : `Nothing is known about "${name}". Names look like notes.links, table:notes, features/notes or function:mcp.`
  },

  list(_, { texts, files }) {
    return texts.map((text) => `${stateOf(text, files).padEnd(12)}${text.kind.padEnd(10)}${text.id.padEnd(34)}${text.title}`).join('\n')
  },

  check(_, { texts, files }) {
    const problems = findProblems(texts, files)
    if (problems.length) process.exitCode = 1

    const outdated = texts.filter((text) => stateOf(text, files) === 'needs_check')
    return [
      ...problems,
      ...outdated.map(({ id, title }) => `needs check: ${id} (${title}). Read it, correct it if needed, then: pnpm kb confirm ${id}`),
      `${texts.length} texts, ${problems.length} problems, ${outdated.length} need a check.`,
    ].join('\n')
  },

  confirm(id, { texts, files }) {
    const text = texts.find((item) => item.id === id)
    if (!text) return `No text "${id}".`

    const path = join(ROOT, FOLDER, text.path)
    const lines = readFileSync(path, 'utf8').split('\n').filter((line) => !/^checked:/.test(line))
    const end = lines.indexOf('---', 1)
    lines.splice(end, 0, `checked: ${fingerprintOf(text, files)}`)
    writeFileSync(path, lines.join('\n').replace(/^state: .*$/m, 'state: current'))
    return `${id} is current for the code as it is now.`
  },

  site(_, { texts, files }) {
    const folder = join(ROOT, FOLDER, '.site')
    mkdirSync(folder, { recursive: true })
    const page = join(folder, 'index.html')
    writeFileSync(page, buildSite(texts, files))
    return `Open ${pathToFileURL(page)}`
  },
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name = 'list', ...words] = process.argv.slice(2)
  const command = Object.hasOwn(commands, name) ? commands[name] : null

  console.log(
    command
      ? command(words.join(' '), { texts: readTexts(), files: readFiles() })
      : `Use one of: ${Object.keys(commands).join(', ')}`,
  )
}
