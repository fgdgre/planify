import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { computed, ref } from 'vue'
import { createFakeClient } from '@shared/api/demo/fake-client'

let db: ReturnType<typeof createFakeClient>

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: (table: string) => db.from(table as never) }) }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({}) }))
vi.stubGlobal('storeToRefs', () => ({ user: ref({ id: '11111111-1111-4111-8111-111111111111' }) }))
vi.stubGlobal('computed', computed)
vi.stubGlobal('ref', ref)
vi.stubGlobal('defineStore', defineStore)

const { useActivityLog } = await import('@features/notification-center/composables/useActivityLog')
const { useActivityLogStore } = await import('@features/notification-center/stores/activity-log')

const entry = (id: string, action: string, title: string, userId = '11111111-1111-4111-8111-111111111111') => ({
  id, user_id: userId, action, title, details: null, entity_id: null, created_at: `2026-12-0${id.slice(-1)}T10:00:00.000Z`,
})

describe('useActivityLog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    db = createFakeClient({
      calendar_events: [],
      google_accounts: [],
      notes: [],
      settings: [],
      notifications: [],
      notification_preferences: [],
      activity_log: [
        entry('00000000-0000-4000-8000-000000000001', 'note_created', 'Studio demo checklist'),
        entry('00000000-0000-4000-8000-000000000002', 'event_created', 'Weekly retro'),
        entry('00000000-0000-4000-8000-000000000003', 'event_created', 'Not mine', '22222222-2222-4222-8222-222222222222'),
      ] as never,
    })
  })

  it('lists only the user entries, newest first', async () => {
    const store = useActivityLogStore()
    await useActivityLog().refreshActivity()

    expect(store.entries.map((e) => e.title)).toEqual(['Weekly retro', 'Studio demo checklist'])
  })

  it('finds entries by the kind of action', async () => {
    const store = useActivityLogStore()
    store.setSearch('note')
    await useActivityLog().refreshActivity()

    expect(store.entries.map((e) => e.title)).toEqual(['Studio demo checklist'])
  })
})
