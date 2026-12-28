import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const code = readFileSync('public/push-worker.js', 'utf8')
const showNotification = vi.fn()
const openWindow = vi.fn()

const start = () => {
  const listeners: Record<string, (event: unknown) => void> = {}
  const worker = {
    location: { origin: 'https://planify.example' },
    registration: { showNotification },
    clients: { openWindow },
    addEventListener: (name: string, listener: (event: unknown) => void) => { listeners[name] = listener },
  }
  new Function('self', code)(worker)
  return listeners
}

const push = (message: unknown) => start().push!({ data: { json: () => message }, waitUntil: () => {} })
const click = (data: unknown, action = '') => {
  const close = vi.fn()
  start().notificationclick!({ action, notification: { close, data }, waitUntil: () => {} })
  return close
}

describe('the service worker for notifications', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows what arrives and offers to join when there is a link', () => {
    push({ title: 'Team sync', body: 'Starts at 14:00', url: 'https://planify.example/app/', tag: 'event-1', joinUrl: 'https://meet.example/a' })

    expect(showNotification).toHaveBeenCalledWith('Team sync', expect.objectContaining({
      body: 'Starts at 14:00',
      tag: 'event-1',
      actions: [{ action: 'join', title: 'Join' }],
      data: { url: 'https://planify.example/app/', joinUrl: 'https://meet.example/a' },
    }))
  })

  it('shows something even when the text cannot be read, because the browser demands it', () => {
    start().push!({ data: { json: () => { throw new Error('broken') } }, waitUntil: () => {} })
    start().push!({ data: null, waitUntil: () => {} })

    expect(showNotification).toHaveBeenCalledTimes(2)
    expect(showNotification.mock.calls[0]![0]).toBe('Planify')
  })

  it('opens the event on a click and the meeting on Join', () => {
    const data = { url: 'https://planify.example/app/calendar/?eventId=1', joinUrl: 'https://meet.example/a' }

    expect(click(data)).toHaveBeenCalled()
    expect(openWindow).toHaveBeenLastCalledWith('https://planify.example/app/calendar/?eventId=1')
    click(data, 'join')
    expect(openWindow).toHaveBeenLastCalledWith('https://meet.example/a')
  })

  it('never opens another site or a script from a click', () => {
    for (const url of ['https://evil.example/', 'javascript:alert(1)', '', undefined]) {
      click({ url })
      expect(openWindow).toHaveBeenLastCalledWith('https://planify.example/app/')
    }
    click({ url: 'https://planify.example/app/', joinUrl: 'javascript:alert(1)' }, 'join')
    expect(openWindow).toHaveBeenLastCalledWith('https://planify.example/app/')
  })

  it('stores no pages, so it can never serve an old version', () => {
    expect(Object.keys(start()).sort()).toEqual(['notificationclick', 'push'])
  })
})
