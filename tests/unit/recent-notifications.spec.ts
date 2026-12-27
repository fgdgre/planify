import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref, watch } from 'vue'

const replace = vi.fn()
Object.entries({ computed, ref, watch, storeToRefs: (store: unknown) => store, useRoute: () => ({ query: {} }), useRouter: () => ({ replace }) })
  .forEach(([name, value]) => vi.stubGlobal(name, value))

const row = (id: string, type = 'event_created', readAt: string | null = null) => ({
  id, user_id: 'u1', type, source: 'google', title: id, description: null, author_name: null, author_email: null, calendar_event_id: 'e1', event_start_at: null,
  read_at: readAt, created_at: '2026-12-22T08:00:00Z', recurring_event_id: null, recurrence_rule: null, occurrence_count: null, reminder_lead_minutes: null, all_day: false, previous_start_at: null,
})
const not = vi.fn()
const latest = ref<unknown>(null)
const markAsRead = vi.fn(async () => '2026-12-22T09:00:00Z')
const markAllAsRead = vi.fn(async () => '2026-12-22T09:00:00Z' as string | null)

vi.mock('@shared/api/supabase', () => ({
  useDb: () => {
    const query = { select: () => query, eq: () => query, not: (...args: unknown[]) => (not(...args), query), order: () => query, range: async () => ({ data: [row('n1'), row('n2'), row('n3', 'event_created', 'x')], error: null }) }
    return { from: () => query }
  },
}))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: ref({ id: 'u1' }) }) }))
vi.mock('@entities/notification', () => ({ useUnreadNotifications: () => ({ latest, unreadCount: ref(2), markAsRead, markAllAsRead }) }))
vi.mock('@features/notification-center/schemas/notification', () => ({ notificationsResponseSchema: { safeParse: (data: unknown) => ({ success: true, data }) } }))

const { useRecentNotifications } = await import('@features/notification-center/composables/useRecentNotifications')

const loadList = async () => {
  const list = effectScope().run(() => useRecentNotifications())!
  await list.load()
  return list
}
const unread = ({ changes }: Awaited<ReturnType<typeof loadList>>) => changes.value.filter(({ isUnread }) => isUnread).map(({ id }) => id)

beforeEach(() => {
  vi.clearAllMocks()
  latest.value = null
})

describe('the changes on Home', () => {
  it('leaves out reminders and lost connections, which Home shows elsewhere', async () => {
    const list = await loadList()
    expect(not).toHaveBeenCalledWith('type', 'in', '(event_reminder,account_reconnect)')

    latest.value = row('reminder', 'event_reminder')
    await nextTick()
    expect(list.changes.value).toHaveLength(3)

    latest.value = row('fresh')
    await nextTick()
    expect(list.changes.value[0]!.id).toBe('fresh')
  })

  it('marks one as read without opening it', async () => {
    const list = await loadList()
    await list.read('n1')

    expect(markAsRead).toHaveBeenCalledWith(['n1'])
    expect(unread(list)).toEqual(['n2'])
    expect(replace).not.toHaveBeenCalled()
  })

  it('marks all as read, and changes nothing when saving fails', async () => {
    const list = await loadList()
    markAllAsRead.mockResolvedValueOnce(null)
    await list.readAll()
    expect(unread(list)).toEqual(['n1', 'n2'])

    await list.readAll()
    expect(unread(list)).toEqual([])
  })

  it('opens the event of a change and marks it as read', async () => {
    const list = await loadList()
    await list.open('n2')

    expect(unread(list)).toEqual(['n1'])
    expect(replace).toHaveBeenCalledWith({ query: { eventId: 'e1' } })
  })
})
