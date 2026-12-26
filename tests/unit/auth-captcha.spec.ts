import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCaptcha } from '@features/auth/lib/captcha'

type Options = Record<string, (value?: unknown) => unknown> & { sitekey: string; appearance: string }

const setup = () => {
  const seen = { options: null as Options | null, resets: 0, removed: 0 }
  const turnstile = {
    render: (_: HTMLElement, options: Options) => {
      seen.options = options
      return 'w1'
    },
    reset: () => { seen.resets += 1 },
    remove: () => { seen.removed += 1 },
  }
  const load = vi.fn(() => Promise.resolve(turnstile as never))
  return { seen, load, box: document.createElement('div') }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('captcha', () => {
  it('does nothing without a key', async () => {
    const { load, box } = setup()
    const captcha = createCaptcha({ siteKey: '', load })
    await captcha.mount(box)

    expect(captcha.isOn).toBe(false)
    expect(await captcha.getToken()).toBeUndefined()
    expect(load).not.toHaveBeenCalled()
  })

  it('stays out of sight unless Cloudflare needs the person', async () => {
    const { load, box, seen } = setup()
    await createCaptcha({ siteKey: 'key', load }).mount(box)

    expect(seen.options).toMatchObject({ sitekey: 'key', appearance: 'interaction-only', theme: 'light' })
  })

  it('waits for the proof and uses each one once', async () => {
    const { load, box, seen } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)

    const first = captcha.getToken()
    seen.options!.callback!('proof-1')
    expect(await first).toBe('proof-1')

    captcha.renew()
    expect(seen.resets).toBe(1)
    const second = captcha.getToken()
    seen.options!.callback!('proof-2')
    expect(await second).toBe('proof-2')
  })

  it('does not hand out an expired proof', async () => {
    const { load, box, seen } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)
    seen.options!.callback!('old')
    seen.options!['expired-callback']!()

    const token = captcha.getToken()
    seen.options!.callback!('fresh')
    expect(await token).toBe('fresh')
  })

  it('lets the form go on when Cloudflare cannot load', async () => {
    const { box } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load: () => Promise.reject(new Error('blocked')) })
    await captcha.mount(box)

    expect(await captcha.getToken()).toBeUndefined()
  })

  it('tries to load again for the next attempt', async () => {
    const { box, seen, load } = setup()
    load.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)
    expect(await captcha.getToken()).toBeUndefined()

    captcha.renew()
    await vi.waitFor(() => expect(seen.options).not.toBeNull())
    const token = captcha.getToken()
    seen.options!.callback!('late')
    expect(await token).toBe('late')
  })

  it('stops waiting when nothing happens or the check fails', async () => {
    const { load, box, seen } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)

    const silent = captcha.getToken()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await silent).toBeUndefined()

    const failed = captcha.getToken()
    expect(seen.options!['error-callback']!('300030')).toBe(true)
    expect(await failed).toBeUndefined()
  })

  it('gives the person time when they have to click', async () => {
    const { load, box, seen } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)

    const token = captcha.getToken()
    seen.options!['before-interactive-callback']!()
    await vi.advanceTimersByTimeAsync(60_000)
    seen.options!.callback!('clicked')
    expect(await token).toBe('clicked')
  })

  it('cleans up when the page is left, also while loading', async () => {
    const { load, box, seen } = setup()
    const captcha = createCaptcha({ siteKey: 'key', load })
    await captcha.mount(box)
    const waiting = captcha.getToken()
    captcha.unmount()
    expect(await waiting).toBeUndefined()
    expect(seen.removed).toBe(1)

    const quick = setup()
    const left = createCaptcha({ siteKey: 'key', load: quick.load })
    const mounting = left.mount(quick.box)
    left.unmount()
    await mounting
    expect(quick.seen.options).toBeNull()
  })
})
