import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'

let db: ReturnType<typeof createFakeClient>
let failWrites = false

vi.mock('@shared/api/supabase', () => ({
  useDb: () => ({
    from: (table: string) => {
      const builder = db.from(table as never)
      if (!failWrites) return builder
      return new Proxy(builder, {
        get(target, prop) {
          if (prop === 'upsert') return () => Promise.resolve({ data: null, error: { message: 'offline' } })
          return Reflect.get(target, prop)
        },
      })
    },
  }),
}))

const { useNotificationPreferences } = await import('@entities/notification/composables/useNotificationPreferences')

const emptyDb = (preferences: object[] = []) => createFakeClient({
  calendar_events: [],
  google_accounts: [],
  notes: [],
  settings: [],
  notifications: [],
  activity_log: [],
  notification_preferences: preferences as never,
})

describe('useNotificationPreferences', () => {
  beforeEach(() => {
    failWrites = false
    db = emptyDb()
  })

  it('treats a user without saved preferences as everything on', async () => {
    const { load, switches } = useNotificationPreferences()
    await load('u1')

    expect(Object.values(switches.value).every(Boolean)).toBe(true)
  })

  it('loads saved switches', async () => {
    db = emptyDb([{ user_id: 'u1', event_created: false, event_invited: true, event_cancelled: true, event_deleted: true, account_connected: true, account_disconnected: true, preferences_updated: false, updated_at: '2026-12-06T00:00:00.000Z' }])
    const { load, switches } = useNotificationPreferences()
    await load('u1')

    expect(switches.value.event_created).toBe(false)
    expect(switches.value.preferences_updated).toBe(false)
    expect(switches.value.event_invited).toBe(true)
  })

  it('saves one switch and keeps the others', async () => {
    const { load, setSwitches, switches } = useNotificationPreferences()
    await load('u1')

    expect(await setSwitches('u1', { event_deleted: false })).toBe(true)

    expect(switches.value.event_deleted).toBe(false)
    const { data } = await db.from('notification_preferences').select('event_deleted, event_created').eq('user_id', 'u1').single()
    expect(data).toEqual({ event_deleted: false, event_created: true })
  })

  it('puts the switch back and reports the error when saving fails', async () => {
    const { load, setSwitches, switches, error } = useNotificationPreferences()
    await load('u1')
    failWrites = true

    expect(await setSwitches('u1', { event_created: false })).toBe(false)

    expect(switches.value.event_created).toBe(true)
    expect(error.value).toBe('offline')
  })
})
