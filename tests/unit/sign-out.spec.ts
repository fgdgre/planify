import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, watch } from 'vue'
import { createPinia, defineStore, setActivePinia } from 'pinia'

Object.entries({ computed, defineStore, ref, watch }).forEach(([name, value]) => vi.stubGlobal(name, value))

const WITHOUT_PRIVATE_DATA = ['useAppSidebar', 'useToastStore']

const filesIn = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    return entry.isDirectory() ? filesIn(path) : /\.(ts|vue)$/.test(path) ? [path] : []
  })

const root = join(__dirname, '../../app')
const signOut = readFileSync(join(root, 'plugins/auth-listener.client.ts'), 'utf8')
const sources = filesIn(root).map((path) => readFileSync(path, 'utf8'))

describe('sign-out', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  it('asks every store to know how to empty itself', () => {
    const stores = sources.flatMap((source) => [...source.matchAll(/export const (use\w+) = defineStore/g)].map(([, name]) => ({ name: name!, source })))
    const forgotten = stores.filter(({ name, source }) => !WITHOUT_PRIVATE_DATA.includes(name) && !signOut.includes(`${name}()`) && !/const reset = \(/.test(source))

    expect(stores.length).toBeGreaterThan(8)
    expect(forgotten.map(({ name }) => name)).toEqual([])
  })

  it('empties every store that was used', async () => {
    const { emptyStores, rememberStores } = await import('../../app/shared/lib/private-stores')
    const { createApp } = await import('vue')
    const pinia = createPinia()
    rememberStores(pinia)
    createApp({}).use(pinia)
    const { useNotesStore } = await import('../../app/features/notes/stores/notes')
    const notes = useNotesStore(pinia)
    notes.setList('alone', [{ id: 'n' } as never])
    emptyStores()

    expect(notes.lists.alone).toEqual([])
  })

  it('empties the stores with notes, notifications, log and events', async () => {
    const { useNotesStore } = await import('../../app/features/notes/stores/notes')
    const { useNotificationListStore } = await import('../../app/features/notification-center/stores/notification-list')
    const { useActivityLogStore } = await import('../../app/features/notification-center/stores/activity-log')
    const { useCalendarStore } = await import('../../app/entities/calendar/stores/calendar')
    const notes = useNotesStore()
    const list = useNotificationListStore()
    const log = useActivityLogStore()
    const calendar = useCalendarStore()

    notes.setList('alone', [{ id: 'n' } as never])
    notes.setSearch('secret')
    list.addNotification({ id: 'x' } as never)
    list.setSearch('secret')
    log.setEntries([{ id: 'l' } as never])
    log.setSearch('secret')
    calendar.setEvents([{ id: 'e' } as never])
    calendar.setSelectedEvent({ id: 'e' } as never)
    calendar.setViewRange({ start: 'a', end: 'b' })
    for (const store of [notes, list, log, calendar]) store.reset()

    expect([notes.lists.alone, notes.search, list.notifications, list.search, log.entries, log.search]).toEqual([[], '', [], '', [], ''])
    expect([calendar.events, calendar.selectedEvent, calendar.viewRange]).toEqual([[], null, null])
  })

  it('keeps drafts apart by person and removes them all', async () => {
    const { clearDrafts, draftsKey } = await import('../../app/shared/lib/drafts')

    expect(draftsKey('notes', 'u1')).not.toBe(draftsKey('notes', 'u2'))

    localStorage.setItem(draftsKey('notes', 'u1'), '{}')
    localStorage.setItem('planify:event-sidebar-note-drafts', '{}')
    localStorage.setItem('planify:calendar-filters:u1', '[]')
    clearDrafts()

    expect(Object.keys(localStorage)).toEqual(['planify:calendar-filters:u1'])
  })

  it('has no drafts without a person', () => {
    expect(sources.filter((source) => /useStorage[^\n]*'planify:/.test(source))).toEqual([])
  })
})
