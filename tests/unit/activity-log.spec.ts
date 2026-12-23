import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { computed, ref } from 'vue'
import { createFakeClient } from '@shared/api/demo/fake-client'

let db: ReturnType<typeof createFakeClient>

const rpc = vi.fn()
const toast = { showErrorToast: vi.fn(), showSuccessToast: vi.fn() }
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: (table: string) => db.from(table as never), rpc }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => toast }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({}) }))
vi.stubGlobal('storeToRefs', () => ({ user: ref({ id: '11111111-1111-4111-8111-111111111111' }) }))
vi.stubGlobal('computed', computed)
vi.stubGlobal('ref', ref)
vi.stubGlobal('defineStore', defineStore)

const { useActivityLog } = await import('@features/notification-center/composables/useActivityLog')
const { useActivityLogStore } = await import('@features/notification-center/stores/activity-log')

const { toLogToast } = await import('@features/notification-center/helpers/to-log-toast')

const entry = (id: string, action: string, title: string, userId = '11111111-1111-4111-8111-111111111111') => ({
  id, user_id: userId, action, title, details: null, entity_id: null, created_at: `2026-12-0${id.slice(-1)}T10:00:00.000Z`,
})

describe('useActivityLog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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

  it('restores an entry and reads the log again', async () => {
    rpc.mockResolvedValue({ data: 'restored', error: null })
    await useActivityLog().restoreChange('00000000-0000-4000-8000-000000000001')

    expect(rpc).toHaveBeenCalledWith('restore_change', { entry_id: '00000000-0000-4000-8000-000000000001' })
    expect(toast.showSuccessToast).toHaveBeenCalledTimes(1)
    expect(useActivityLogStore().entries).toHaveLength(2)
  })

  it('explains why an entry was not restored', async () => {
    rpc.mockResolvedValue({ data: 'gone', error: null })
    await useActivityLog().restoreChange('x')
    expect(toast.showErrorToast).toHaveBeenCalledWith(expect.objectContaining({ description: expect.stringContaining('deleted later') }))

    rpc.mockResolvedValue({ data: null, error: { message: 'relation secrets' } })
    await useActivityLog().restoreChange('x')
    expect(toast.showErrorToast).toHaveBeenLastCalledWith(expect.objectContaining({ description: 'Something went wrong. Try again.' }))
  })
})

describe('a log entry', () => {
  const deleted = (over = {}) => ({
    ...entry('00000000-0000-4000-8000-000000000001', 'note_deleted', 'Plan'),
    assistant_name: null,
    restorable_until: new Date(Date.now() + 60_000).toISOString(),
    restored_at: null,
    ...over,
  })

  it('names who made the change', () => {
    expect(toLogToast(deleted()).description).toBe('You deleted a note')
    expect(toLogToast(deleted({ assistant_name: 'Claude' })).description).toBe('Claude deleted a note')
  })

  it('offers Restore only while it can be restored', async () => {
    const restore = vi.fn()
    const [action] = toLogToast(deleted(), restore).actions!
    await action!.onClick()
    expect(restore).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001')

    for (const over of [{ restorable_until: null }, { restorable_until: '2026-01-01T00:00:00Z' }, { restored_at: '2026-12-01T00:00:00Z' }]) {
      expect(toLogToast(deleted(over), restore).actions).toBeUndefined()
    }
    expect(toLogToast(deleted({ restored_at: '2026-12-01T00:00:00Z' })).description).toContain('Restored')
  })
})
