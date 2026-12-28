import { existsSync, readFileSync } from 'node:fs'
import { createECDH } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createPushKeys, savePushKeys } from '../../scripts/push-keys.mjs'

describe('keys for browser notifications', () => {
  it('makes a pair that belongs together, in the form browsers expect', () => {
    const { publicKey, privateKey } = createPushKeys()
    const check = createECDH('prime256v1')
    check.setPrivateKey(Buffer.from(privateKey, 'base64url'))

    expect(publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/)
    expect(privateKey).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(check.getPublicKey('base64url')).toBe(publicKey)
  })

  it('hands the keys over in a file that is gone afterwards and shows none of them', () => {
    let file = ''
    let saved = ''
    const run = vi.fn((args: string[]) => {
      if (args[1] === 'list') return '[{"name":"TELEGRAM_BOT_TOKEN"}]'
      file = args[args.indexOf('--env-file') + 1]!
      saved = readFileSync(file, 'utf8')
      return ''
    })
    const message = savePushKeys(run)

    expect(saved).toMatch(/^VAPID_PUBLIC_KEY=.{87}\nVAPID_PRIVATE_KEY=.{43}\n$/)
    expect(existsSync(file)).toBe(false)
    expect(run.mock.calls[1]![0]).toContain('--yes')
    const privateKey = saved.split('VAPID_PRIVATE_KEY=')[1]!.trim()
    expect(message + JSON.stringify(run.mock.calls)).not.toContain(privateKey)
  })

  it('never replaces keys that exist, because every connected browser would stop working', () => {
    const run = vi.fn(() => '[{"name":"VAPID_PRIVATE_KEY"}]')

    expect(savePushKeys(run)).toContain('already')
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('removes the file when saving fails', () => {
    let file = ''
    const run = (args: string[]) => {
      if (args[1] === 'list') return '[]'
      file = args[args.indexOf('--env-file') + 1]!
      throw new Error('no access')
    }

    expect(() => savePushKeys(run)).toThrow('no access')
    expect(existsSync(file)).toBe(false)
  })
})
