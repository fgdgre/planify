<script lang="ts" setup>
import { trackClick } from '@shared/lib/analytics'
import { ScheduleXCalendar } from '@schedule-x/vue'
import { CalendarFilters, CalendarResults, useCalendarApp, useCalendarSwipe, useDragToCreate } from '@widgets/calendar'
import { useCalendarFilters, useCalendarFiltersStore, useCalendarStore, useEventFilter } from '@entities/calendar'
import { useSyncOnReturn } from '@features/integrations/google-calendar'
import { useTourTarget } from '@shared/api/demo'

definePageMeta({
  layout: 'app',
  title: 'Calendar',
  middleware: ['google-calendar-events'],
})

const { calendarApp, openEventCreate, openEventView, refreshEvents, isRefreshing } = useCalendarApp()

const gridRef = useTemplateRef('gridRef')
useTourTarget('calendarGrid', gridRef)
useCalendarSwipe(gridRef, calendarApp)

const calendarStore = useCalendarStore()
const { events, newEvent, viewRange } = storeToRefs(calendarStore)
useDragToCreate(gridRef, newEvent, [events, viewRange], (date) => void openEventCreate({ date, all_day: false }), calendarStore.moveNewEvent)
useSyncOnReturn()

const route = useRoute()
const router = useRouter()

const openCreateEvent = async () => {
  await router.replace({
    query: {
      ...route.query,
      eventId: undefined,
      eventNoteId: undefined,
      eventStart: undefined,
      eventEnd: undefined,
      eventAllDay: undefined,
      action: 'create',
    },
  })
}

useEventFilter().start()
const filtersStore = useCalendarFiltersStore()
const { asList, isFiltering } = storeToRefs(filtersStore)
const { matchingEvents, foundEvents } = useCalendarFilters()

const isList = computed(() => isFiltering.value && asList.value)
const resultText = computed(() => {
  const count = isList.value ? foundEvents.value.length : matchingEvents.value.length
  return `${count} ${count === 1 ? 'event' : 'events'}${isList.value ? '' : ' in these days'}`
})
const RESULT_VIEWS = [
  { value: 'grid', label: 'In calendar' },
  { value: 'list', label: 'As a list' },
]
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton color="primary" data-testid="calendar-new-event" v-bind="trackClick('calendar_new_event')" @click="openCreateEvent">
      New Event
    </SupaButton>
  </Teleport>

  <CalendarFilters />

  <div ref="gridRef" class="planify-calendar relative min-h-0 overflow-hidden" :class="isList ? 'is-list shrink-0' : 'flex-1'">
    <ScheduleXCalendar :calendar-app="calendarApp">
      <template #headerContentRightPrepend>
        <div v-show="isFiltering" class="flex items-center gap-3 whitespace-nowrap">
          <span class="text-sm text-black/60" role="status" data-testid="filter-count">{{ resultText }}</span>
          <SupaSegmented :model-value="asList ? 'list' : 'grid'" :options="RESULT_VIEWS" test-id-prefix="results" @update:model-value="(value) => filtersStore.setAsList(value === 'list')" />
        </div>
      </template>
      <template #headerContentRightAppend>
        <SupaButton
          outline
          icon="lucide:refresh-cw"
          :loading="isRefreshing"
          :ui="{ button: 'shrink-0 border-border text-foreground hover:bg-placeholder/10 px-2.5', icon: 'size-4' }"
          data-testid="calendar-refresh"
          :aria-label="isRefreshing ? 'Syncing events' : 'Sync events'"
          @click="refreshEvents"
          v-bind="trackClick('calendar_sync')"
        >
        </SupaButton>
      </template>
    </ScheduleXCalendar>
  </div>

  <CalendarResults v-if="isList" @open="openEventView" />
</template>

<style scoped>
:deep(.sx-vue-calendar-wrapper) {
  height: 100%;
}

:deep(.sx__week-grid) {
  isolation: isolate;
}

:deep(.sx__time-grid-event.is-event-copy),
:deep(.sx__date-grid-event.sx__date-grid-event--copy) {
  opacity: 0.92;
  z-index: 20 !important;
  pointer-events: none;
}

:deep(.sx__time-grid-event:not(.is-event-copy):has(+ .is-event-copy)),
:deep(.sx__date-grid-event:not(.sx__date-grid-event--copy):has(+ .sx__date-grid-event--copy)) {
  opacity: 0.2;
}

:deep(.sx__event.is-cancelled) {
  opacity: 0.55;
  text-decoration: line-through;
  background-image: repeating-linear-gradient(135deg, transparent 0 6px, rgb(0 0 0 / 0.06) 6px 12px);
}

:deep(.sx__event.is-declined) {
  opacity: 0.5;
  color: var(--color-foreground) !important;
  background: transparent !important;
  outline: 1px dashed currentColor;
  outline-offset: -1px;
}

:deep(.sx__event.is-search-dim) {
  opacity: 0.3;
  filter: grayscale(1);
}

:deep(.sx__event.is-search-match) {
  box-shadow: 0 0 0 2px var(--color-primary, #2563eb);
  z-index: 10;
}

:deep(.sx__event.is-beside) {
  opacity: 0.45;
}

:deep(.sx__event) {
  transition: opacity 0.15s ease;
}

:deep(.sx__event.is-selected) {
  z-index: 12;
  opacity: 1;
  box-shadow: 0 0 0 2px var(--color-primary-deep), 0 6px 18px rgb(9 9 11 / 0.25);
  animation: focus-pulse 1.4s ease-out 1;
}

:deep(.sx__event.is-search-focus) {
  z-index: 11;
  animation: focus-pulse 1.4s ease-out 3;
}

@keyframes focus-pulse {
  0% {
    box-shadow: 0 0 0 2px var(--color-primary, #2563eb), 0 0 0 0 color-mix(in srgb, var(--color-primary, #2563eb) 55%, transparent);
  }
  70% {
    box-shadow: 0 0 0 2px var(--color-primary, #2563eb), 0 0 0 10px color-mix(in srgb, var(--color-primary, #2563eb) 0%, transparent);
  }
  100% {
    box-shadow: 0 0 0 2px var(--color-primary, #2563eb), 0 0 0 0 transparent;
  }
}
</style>
