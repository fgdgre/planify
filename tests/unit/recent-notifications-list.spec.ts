import { describe, expect, it, vi } from 'vitest'
import { Suspense, defineComponent, h, ref, useTemplateRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { formStubs } from './helpers/form-stubs'

vi.stubGlobal('useTemplateRef', useTemplateRef)

const read = vi.fn()
const open = vi.fn()
const change = { id: 'n1', icon: 'x', tone: 'gone', title: 'Yoga class', isGone: true, action: 'cancelled', before: null, when: 'Wed 23 Dec, 16:00', ago: '1h ago', isUnread: true }

vi.mock('@shared/api/demo', () => ({ resolveAppPath: (path: string) => path, useTourTarget: vi.fn() }))
vi.mock('@features/notification-center/composables/useRecentNotifications', () => ({
  useRecentNotifications: () => ({ changes: ref([change]), loading: ref(false), error: ref(null), unreadCount: ref(1), load: vi.fn(), open, read, readAll: vi.fn() }),
}))

const { default: RecentNotifications } = await import('@features/notification-center/components/RecentNotifications.vue')

describe('the list of changes', () => {
  it('reads as a sentence, crosses out what is gone and can be marked as read', async () => {
    const page = mount(defineComponent({ setup: () => () => h(Suspense, null, { default: () => h(RecentNotifications) }) }), {
      global: { stubs: { ...formStubs, SupaIcon: true, SupaSkeleton: true, SupaInlineAlert: true, NuxtLink: { template: '<a><slot /></a>' } } },
    })
    await flushPromises()
    const row = page.get('[data-testid="home-change"]')

    const lines = row.findAll('button .block').map((line) => line.text().replace(/\s+/g, ' '))
    expect(lines).toEqual(['Yoga class cancelled', 'Wed 23 Dec, 16:00, 1h ago'])
    expect(row.get('s').text()).toBe('Yoga class')

    await row.get('[aria-label="Mark as read: Yoga class"]').trigger('click')
    expect(read).toHaveBeenCalledWith('n1')
    expect(open).not.toHaveBeenCalled()
  })
})
