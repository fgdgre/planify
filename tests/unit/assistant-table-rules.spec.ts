import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const DIRECTORY = 'supabase/migrations'
const RULES_ADDED_IN = '20261222180000_assistant_access.sql'

const tablesWithoutRule = (sql: string) =>
  [...sql.matchAll(/create table (?:if not exists )?(?:public\.)?"?(\w+)"?\s*\(/gi)]
    .map(([, table]) => table!)
    .filter((table) => !new RegExp(`create policy assistants_\\w+\\s+on (?:public\\.)?"?${table}"?\\s+as restrictive`, 'i').test(sql))

describe('rules for connected assistants', () => {
  it('finds a new table that says nothing about assistants', () => {
    expect(tablesWithoutRule('create table public.tasks (id uuid);')).toEqual(['tasks'])
    expect(
      tablesWithoutRule(
        'create table public.tasks (id uuid);\ncreate policy assistants_have_no_access on public.tasks as restrictive for all to authenticated using (not (select private.is_assistant_request()));',
      ),
    ).toEqual([])
  })

  it('every later migration that adds a table decides what assistants may do with it', () => {
    const missing = readdirSync(DIRECTORY)
      .filter((file) => file.endsWith('.sql') && file > RULES_ADDED_IN)
      .flatMap((file) => tablesWithoutRule(readFileSync(join(DIRECTORY, file), 'utf8')).map((table) => `${file}: ${table}`))

    expect(missing).toEqual([])
  })
})
