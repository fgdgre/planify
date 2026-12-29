<script setup lang="ts">
import { firstDayOf, dayToDate, PriorityMark, sourceIdOf, startOf, endOf, useCalendarFilters, useCalendarFiltersStore } from '@entities/calendar'
import type { CalendarEventDisplay, EventFilter } from '@entities/calendar'
import { usePriorities, useSources } from '@features/settings'
import { timesOf } from '@shared/lib/clock'

defineEmits<{ open: [event: CalendarEventDisplay] }>()

const NAMES: Record<keyof EventFilter, string> = { person: 'Person', account: 'Account', answer: 'My answer', note: 'Notes', priority: 'Priority', kind: 'More' }

const store = useCalendarFiltersStore()
const { finding, activeFilters, searchQuery } = storeToRefs(store)
const { foundEvents } = useCalendarFilters()
const { sourceOf } = useSources()
const { priorityOf } = usePriorities()

const dayTitle = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const byDay = (events: CalendarEventDisplay[]) => {
  const days = new Map<string, CalendarEventDisplay[]>()
  for (const event of events) days.set(firstDayOf(event), [...(days.get(firstDayOf(event)) ?? []), event])
  return [...days].map(([day, list]) => ({ day, title: dayTitle.format(dayToDate(day)), events: list }))
}

const groups = computed(() => {
  const today = new Date().setHours(0, 0, 0, 0)
  const sorted = [...foundEvents.value].sort((one, two) => startOf(one).getTime() - startOf(two).getTime())
  const isPast = (event: CalendarEventDisplay) => endOf(event).getTime() <= today

  return [
    { label: 'Coming', days: byDay(sorted.filter((event) => !isPast(event))) },
    { label: 'Past', days: byDay(sorted.filter(isPast).reverse()) },
  ].filter(({ days }) => days.length)
})
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-10 tablet:px-4" data-testid="calendar-results" :aria-busy="finding">
    <div v-if="!groups.length && !finding" class="mx-auto max-w-md py-14 text-center">
      <p class="text-base font-medium">No event matches all of this.</p>
      <p class="mt-1 text-sm text-black/60">Remove one of them:</p>
      <div class="mt-4 flex flex-wrap justify-center gap-2">
        <SupaButton v-if="searchQuery" outline size="sm" @click="store.clearSearch()">"{{ searchQuery }}"</SupaButton>
        <SupaButton v-for="name in activeFilters" :key="name" outline size="sm" @click="store.setFilter({ [name]: undefined })">{{ NAMES[name] }}</SupaButton>
      </div>
    </div>

    <section v-for="group in groups" :key="group.label" class="mx-auto max-w-3xl">
      <h2 class="pt-6 text-lg font-medium">{{ group.label }}</h2>
      <div v-for="{ day, title, events } in group.days" :key="day">
        <h3 class="pt-4 pb-1.5 text-sm font-medium text-black/60">{{ title }}</h3>
        <button
          v-for="event in events"
          :key="event.id"
          type="button"
          class="flex w-full cursor-pointer items-center gap-3 border-t border-black/8 py-2.5 text-left hover:bg-primary-soft/50"
          data-testid="calendar-result"
          @click="$emit('open', event)"
        >
          <span class="w-1 shrink-0 self-stretch rounded-full" :style="{ backgroundColor: sourceOf(sourceIdOf(event))?.color }" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[15px] font-medium" :class="event.cancelled && 'line-through opacity-60'">{{ event.title }}</span>
            <span class="block truncate text-sm text-black/60">
              {{ event.all_day ? 'Whole day' : timesOf(startOf(event), endOf(event)) }}, {{ sourceOf(sourceIdOf(event))?.label }}
            </span>
          </span>
          <PriorityMark :priority="priorityOf(event)" short />
          <span v-if="event.organizer_name" class="shrink-0 text-sm text-black/60 max-tablet:hidden">{{ event.organizer_name }}</span>
        </button>
      </div>
    </section>
  </div>
</template>
