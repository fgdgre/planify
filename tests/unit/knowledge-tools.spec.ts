// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { findProblems, fingerprintOf, matchesGlob, parseText, stateOf } from '../../knowledge/tools/texts.mjs'
import { createSearch } from '../../knowledge/tools/search.mjs'
import { readRelations, relatedTo } from '../../knowledge/tools/relations.mjs'

const source = (fields: string, body = 'Notes keep their text.\n\n## Limits\n\nA note has up to 500,000 characters.') => `---\n${fields}\n---\n\n${body}\n`
const NOTE = parseText('areas/notes/links.md', source('kind: feature\nstate: current\ntitle: Notes and events\nwords: [connect, attach]\ncovers: [app/notes/**]\nrelates: [notes.undo]\nsources: [63]\nchecked: abc'))
const files = new Map([['app/notes/a.ts', 'one'], ['app/notes/deep/b.ts', 'two'], ['app/other.ts', 'three']])

describe('texts', () => {
  it('reads the fields, the name and the sections', () => {
    expect(NOTE).toMatchObject({ id: 'notes.links', area: 'notes', kind: 'feature', title: 'Notes and events', words: ['connect', 'attach'], sources: ['63'] })
    expect(NOTE.sections.map(({ heading }: { heading: string }) => heading)).toEqual(['', 'Limits'])
  })

  it('matches files by pattern', () => {
    expect([...files.keys()].filter((path) => matchesGlob(path, 'app/notes/**'))).toEqual(['app/notes/a.ts', 'app/notes/deep/b.ts'])
    expect(matchesGlob('app/notes/a.ts', 'app/*/a.ts')).toBe(true)
    expect(matchesGlob('app/notes/deep/b.ts', 'app/*/b.ts')).toBe(false)
    expect(matchesGlob('appXnotes', 'app.notes')).toBe(false)
  })

  it('needs a check as soon as covered code changes', () => {
    const checked = { ...NOTE, checked: fingerprintOf(NOTE, files) }

    expect(stateOf(checked, files)).toBe('current')
    expect(stateOf(checked, new Map([...files, ['app/other.ts', 'changed']]))).toBe('current')
    expect(stateOf(checked, new Map([...files, ['app/notes/a.ts', 'changed']]))).toBe('needs_check')
    expect(stateOf(checked, new Map([...files, ['app/notes/new.ts', 'new']]))).toBe('needs_check')
    expect(stateOf({ ...checked, state: 'draft' }, files)).toBe('draft')
  })

  it('names what is wrong with a text', () => {
    const wrong = parseText('areas/notes/wrong.md', source('kind: story\nstate: done\ncovers: [app/gone/**]\nrelates: [notes.nowhere]'))
    const unread = { ...NOTE, checked: '', relates: [] }

    expect(findProblems([wrong], files)).toEqual([
      'notes.wrong: no title', 'notes.wrong: unknown kind "story"', 'notes.wrong: unknown state "done"',
      'notes.wrong: nothing matches "app/gone/**"', 'notes.wrong: relates to "notes.nowhere", which does not exist',
    ])
    expect(findProblems([unread], files)).toEqual(['notes.links: is current, but nobody confirmed it (pnpm kb confirm notes.links)'])
  })
})

describe('search', () => {
  const other = parseText('areas/calendar/sync.md', source('kind: feature\nstate: draft\ntitle: Google sync\nwords: [refresh, called off]', 'Events are loaded every 15 minutes.\n\n## Cancelled events\n\nThey stay in the calendar until they are removed.'))
  const filler = ['Colors', 'Feedback', 'Time zone', 'Passwords', 'Landing', 'Telegram'].map((title, at) =>
    parseText(`areas/more/${at}.md`, source(`kind: feature\nstate: draft\ntitle: ${title}`, `Everything about ${title.toLowerCase()} for a person.`)))
  const search = createSearch([NOTE, other, ...filler])

  it('returns the written section, not a summary', () => {
    const [first] = search('how long can a note be, how many characters')
    expect(first).toMatchObject({ id: 'notes.links', heading: 'Limits', text: 'A note has up to 500,000 characters.' })
  })

  it('finds a text by the words people really use', () => {
    expect(search('what if a meeting was called off')[0].id).toBe('calendar.sync')
    expect(search('attaching something to an event')[0].id).toBe('notes.links')
  })

  it('says when there is no answer', () => {
    expect(search('salary of the accountant')).toEqual([])
    expect(search('')).toEqual([])
  })
})

describe('relations', () => {
  const code = new Map([
    ['app/shared/constants/api.ts', "TABLES: { NOTES: 'notes' }, FUNCTIONS: { SYNC: 'google-sync' }"],
    ['app/features/notes/a.ts', "import { x } from '@entities/user'\ndb.from(API.TABLES.NOTES); db.functions.invoke(API.FUNCTIONS.SYNC); db.rpc('restore_change')"],
    ['supabase/functions/google-sync/index.ts', "import { y } from '../_shared/google.ts'"],
    ['supabase/functions/_shared/google.ts', "admin.from('notes')"],
    ['supabase/migrations/1.sql', 'create table public.notes (id uuid);\ncreate policy "own notes" on public.notes for select using (true);\ncreate function public.restore_change(x uuid) returns text language sql as $$ select 1 from public.notes $$;\ncreate trigger notes_log after insert on public.notes for each row execute function private.log();'],
    ['tests/unit/a.spec.ts', "import { z } from '@features/notes'"],
  ])
  const relations = readRelations(code)
  const has = (from: string, how: string, to: string) => relations.some((r: { from: string; how: string; to: string }) => r.from === from && r.how === how && r.to === to)

  it('reads them from the code', () => {
    expect(has('features/notes', 'imports', 'entities/user')).toBe(true)
    expect(has('features/notes', 'uses', 'table:notes')).toBe(true)
    expect(has('features/notes', 'calls', 'function:google-sync')).toBe(true)
    expect(has('features/notes', 'calls', 'db:restore_change')).toBe(true)
    expect(has('function:google-sync', 'uses', 'table:notes')).toBe(true)
    expect(has('db:restore_change', 'uses', 'table:notes')).toBe(true)
    expect(has('table:notes', 'guarded by', 'rule:own notes')).toBe(true)
    expect(has('table:notes', 'starts', 'trigger:notes_log')).toBe(true)
    expect(has('features/notes', 'tested by', 'test:a')).toBe(true)
  })

  it('joins texts and code in both directions', () => {
    const text = { ...NOTE, covers: ['app/features/notes/**'], relates: [] }
    expect(relatedTo('notes.links', [text], relations, code)).toContain('explains: features/notes')
    expect(relatedTo('table:notes', [text], relations, code)).toContain('features/notes: uses this')
    expect(relatedTo('features/notes', [text], relations, code)).toContain('explained in: notes.links')
    expect(relatedTo('nothing', [text], relations, code)).toEqual([])
  })
})

describe('website', () => {
  it('shows text as text', async () => {
    const { toHtml, buildSite } = await import('../../knowledge/tools/site.mjs')

    expect(toHtml('## A\n\n- one `x`\n- **two**\n\n1. first\n\n<img src=x onerror=alert(1)>')).toBe(
      '<h2>A</h2>\n<ul>\n<li>one <code>x</code></li>\n<li><strong>two</strong></li>\n</ul>\n<ol>\n<li>first</li>\n</ol>\n<p>&lt;img src=x onerror=alert(1)&gt;</p>',
    )
    expect(buildSite([{ ...NOTE, body: '</script><script>alert(1)' }], files).match(/<\/script>/g)).toHaveLength(1)
  })
})
