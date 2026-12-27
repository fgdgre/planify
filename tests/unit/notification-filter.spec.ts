import { computed, ref, watch } from 'vue'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed, DEMO_USER_ID } from '@shared/api/demo/seed'

for (const [name, value] of Object.entries({ computed, defineStore, ref, storeToRefs, watch })) vi.stubGlobal(name, value)
let db = createFakeClient(createSeed(new Date()))
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))
vi.mock('@entities/user', async () => {
  const { defineStore: define } = await import('pinia')
  return { useUserStore: define('user', () => ({ user: ref({ id: DEMO_USER_ID }) })) }
})
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn() }) }))

const { useNotificationList } = await import('@features/notification-center/composables/useNotificationList')
const { useNotificationListStore } = await import('@features/notification-center/stores/notification-list')

const invitation = 'Studio workshop'

describe('filters of notifications', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const seed = createSeed(new Date())
    const event = seed.calendar_events.find(({ title }) => title === invitation)!
    event.start_at = new Date(Date.now() + 86_400_000).toISOString()
    event.end_at = new Date(Date.now() + 90_000_000).toISOString()
    seed.calendar_events.filter(({ title }) => title !== invitation).forEach((other) => {
      other.response_status = 'accepted'
    })
    db = createFakeClient(seed)
  })

  it('marks an invitation without an answer in its place, until I answer it', async () => {
    const store = useNotificationListStore()
    await useNotificationList().refreshNotifications()

    expect(store.needs.map(({ title }) => title)).toEqual([invitation])
    const listed = store.notifications.filter(({ title }) => title === invitation)
    expect(listed).toHaveLength(1)
    expect(store.isNeeded(listed[0]!.id)).toBe(true)

    await db.from('calendar_events').update({ response_status: 'accepted' }).eq('title', invitation)
    await useNotificationList().refreshNotifications()
    expect(store.isNeeded(listed[0]!.id)).toBe(false)
    expect(store.notifications.map(({ title }) => title)).toContain(invitation)
  })

  it('shows one type', async () => {
    const store = useNotificationListStore()
    store.setFilter({ type: 'event_cancelled' })
    await useNotificationList().refreshNotifications()

    expect(store.notifications.map(({ type }) => type)).toEqual(['event_cancelled'])
  })

  it('shows what is unread, and what needs an action', async () => {
    const store = useNotificationListStore()
    store.setFilter({ status: 'unread' })
    await useNotificationList().refreshNotifications()
    expect(store.notifications.length).toBeGreaterThan(0)
    expect(store.notifications.every((item) => !item.read_at)).toBe(true)

    store.setFilter({ status: 'needs' })
    await useNotificationList().refreshNotifications()
    expect(store.notifications.map(({ title }) => title)).toEqual([invitation])

    store.setFilter({ type: 'event_cancelled' })
    await useNotificationList().refreshNotifications()
    expect(store.notifications).toEqual([])
  })

  it('a filter set while the list is loading wins', async () => {
    const store = useNotificationListStore()
    const list = useNotificationList()
    const first = list.refreshNotifications()
    store.setFilter({ type: 'event_cancelled' })
    await Promise.all([first, list.refreshNotifications()])

    expect(store.notifications.map(({ type }) => type)).toEqual(['event_cancelled'])
    expect(store.loading).toBe(false)
  })

  it('puts live news on top only when it fits the filters', () => {
    const store = useNotificationListStore()
    const news = createSeed(new Date()).notifications.find(({ type }) => type === 'event_cancelled')! as never
    store.setFilter({ type: 'event_moved' })
    store.addNotification(news)
    expect(store.notifications).toHaveLength(0)

    store.setFilter({ type: undefined })
    store.addNotification(news)
    expect(store.notifications).toHaveLength(1)
  })

  it('knows the account of each event', async () => {
    const store = useNotificationListStore()
    await useNotificationList().refreshNotifications()
    const planning = store.needs[0]!

    expect(store.accountOf(planning)).toBe(createSeed(new Date()).google_accounts[1]!.id)
  })
})
