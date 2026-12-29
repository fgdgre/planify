import { computed, ref, watch } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createFakeClient } from '@shared/api/demo/fake-client'
import { createSeed } from '@shared/api/demo/seed'
import type { CalendarEventDisplay } from '@entities/calendar'

for (const [name, value] of Object.entries({ computed, ref, watch })) vi.stubGlobal(name, value)
setActivePinia(createPinia())
const seed = createSeed(new Date(Date.now() + 86_400_000))
const db = createFakeClient(seed)
vi.mock('@shared/api/supabase', () => ({ useDb: () => db }))

const { useEventContext } = await import('@entities/calendar/composables/event-context')
const { mapCalendarEventRowToDisplay } = await import('@entities/calendar/helpers')

const shown = (title: string) => mapCalendarEventRowToDisplay(seed.calendar_events.find((event) => event.title === title)!)

describe('what surrounds an event', () => {
  it('loads guests and the meeting it overlaps', async () => {
    const event = ref<CalendarEventDisplay | null>(shown('Client call'))
    const { guests, overlaps } = useEventContext(event)
    await flushPromises()

    expect(guests.value.map((guest) => guest.name)).toContain('Jordan Lee')
    expect(overlaps.value).toMatchObject([{ event: { id: shown('Design sync').id, title: 'Design sync' }, minutes: 30 }])
  })

  it('a declined or cancelled event overlaps nothing', async () => {
    const event = ref<CalendarEventDisplay | null>({ ...shown('Client call'), declined: true })
    const { overlaps } = useEventContext(event)
    await flushPromises()

    expect(overlaps.value).toEqual([])
  })

  it('the last opened event wins', async () => {
    const event = ref<CalendarEventDisplay | null>(shown('Client call'))
    const { guests, overlaps } = useEventContext(event)
    event.value = shown('Deep work')
    await flushPromises()

    expect(guests.value).toEqual([])
    expect(overlaps.value).toEqual([])
  })
})
