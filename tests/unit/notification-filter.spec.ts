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

  it('an invitation without an answer needs me, until I answer it', async () => {
    const store = useNotificationListStore()
    await useNotificationList().refreshNotifications()

    expect(store.needs.map(({ title }) => title)).toEqual([invitation])
    expect(store.others.map(({ title }) => title)).not.toContain(invitation)

    await db.from('calendar_events').update({ response_status: 'accepted' }).eq('title', invitation)
    await useNotificationList().refreshNotifications()
    expect(store.needs).toEqual([])
    expect(store.others.map(({ title }) => title)).toContain(invitation)
  })

  it('shows one kind, and counts all kinds', async () => {
    const store = useNotificationListStore()
    store.setFilter('changes')
    await useNotificationList().refreshNotifications()

    expect(store.notifications.map(({ type }) => type)).toEqual(['event_cancelled'])
    expect(store.counts).toEqual({ invitations: 4, changes: 1, accounts: 2 })
  })

  it('knows the account of each event', async () => {
    const store = useNotificationListStore()
    await useNotificationList().refreshNotifications()
    const planning = store.needs[0]!

    expect(store.accountOf(planning)).toBe(createSeed(new Date()).google_accounts[1]!.id)
  })
})
