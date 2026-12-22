import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SITE_URL } from '../../app/shared/lib/seo'

const ROOT = resolve(__dirname, '../..')
const commandsIn = (path: string) =>
  [...readFileSync(resolve(ROOT, path), 'utf8').matchAll(/\{ command: '([a-z_]+)', description: (['"])(.+?)\2 \}/g)].map(
    (match) => `${match[1]}: ${match[3]}`,
  )

const read = (path: string) => readFileSync(resolve(ROOT, path))
const profile = () => JSON.parse(read('scripts/telegram-profile.json').toString('utf8')) as { description: string; shortDescription: string }

const jpegSize = (file: Buffer) => {
  let offset = 2
  while (offset < file.length) {
    const marker = file[offset + 1] ?? 0
    const length = file.readUInt16BE(offset + 2)
    if (marker >= 0xc0 && marker <= 0xc2) return { height: file.readUInt16BE(offset + 5), width: file.readUInt16BE(offset + 7) }
    offset += 2 + length
  }
  return null
}

describe('telegram setup script', () => {
  it('registers the same commands the bot answers', () => {
    const answered = commandsIn('supabase/functions/_shared/telegram-messages.ts')

    expect(answered).toHaveLength(5)
    expect(commandsIn('scripts/telegram-setup.mjs')).toEqual(answered)
  })

  it('describes the bot in the empty chat within the Telegram limit', () => {
    const { description } = profile()

    expect(description.length).toBeGreaterThan(0)
    expect(description.length).toBeLessThanOrEqual(512)
  })

  it('links the description to the app so people can check the bot is the real one', () => {
    const { description } = profile()

    expect(description).toContain(SITE_URL)
    expect(description).toContain('Settings')
  })

  it('keeps the profile line within the Telegram limit and names the app address', () => {
    const { shortDescription } = profile()

    expect(shortDescription.length).toBeGreaterThan(0)
    expect(shortDescription.length).toBeLessThanOrEqual(120)
    expect(shortDescription).toContain(new URL(SITE_URL).host)
  })

  it('sends both profile texts from the profile file', () => {
    const script = read('scripts/telegram-setup.mjs').toString('utf8')

    expect(script).toContain("call('setMyDescription', { description: profile.description })")
    expect(script).toContain("call('setMyShortDescription', { short_description: profile.shortDescription })")
  })

  it('ships the bot picture as a square JPG of at least 512 pixels', () => {
    const file = read('scripts/telegram-bot-photo.jpg')

    expect([file[0], file[1]]).toEqual([0xff, 0xd8])
    expect(jpegSize(file)).toEqual({ width: 640, height: 640 })
  })

  it('uploads the picture only when asked', () => {
    const script = read('scripts/telegram-setup.mjs').toString('utf8')

    expect(script).toContain("process.argv.includes('--photo')")
    expect(script).toContain("JSON.stringify({ type: 'static', photo: 'attach://photo_file' })")
  })
})
