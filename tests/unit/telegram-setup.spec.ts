import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(__dirname, '../..')
const commandsIn = (path: string) =>
  [...readFileSync(resolve(ROOT, path), 'utf8').matchAll(/\{ command: '([a-z_]+)', description: (['"])(.+?)\2 \}/g)].map(
    (match) => `${match[1]}: ${match[3]}`,
  )

describe('telegram setup script', () => {
  it('registers the same commands the bot answers', () => {
    const answered = commandsIn('supabase/functions/_shared/telegram-messages.ts')

    expect(answered).toHaveLength(5)
    expect(commandsIn('scripts/telegram-setup.mjs')).toEqual(answered)
  })
})
