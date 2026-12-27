<script lang="ts" setup>
import { trackClick } from '@shared/lib/analytics'
import { ScheduleXCalendar } from '@schedule-x/vue'
import { useCalendarApp, useCalendarSwipe } from '@widgets/calendar'
import { CalendarSearch } from '@entities/calendar'
import { useSyncOnReturn } from '@features/integrations/google-calendar'
import type { CalendarEventDisplay } from '@entities/calendar'
import { useTourTarget } from '@shared/api/demo'

definePageMeta({
  layout: 'app',
  title: 'Calendar',
  middleware: ['google-calendar-events'],
})

const { calendarApp, goToDate, openEventView, refreshEvents, isRefreshing } = useCalendarApp()

const gridRef = useTemplateRef('gridRef')
useTourTarget('calendarGrid', gridRef)
useCalendarSwipe(gridRef, calendarApp)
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

const handleSearchSelect = (event: CalendarEventDisplay) => {
  goToDate(event)
  openEventView(event)
}
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton color="primary" data-testid="calendar-new-event" v-bind="trackClick('calendar_new_event')" @click="openCreateEvent">
      New Event
    </SupaButton>
  </Teleport>

  <div ref="gridRef" class="planify-calendar flex-1 min-h-0 overflow-hidden">
    <ScheduleXCalendar :calendar-app="calendarApp">
      <template #headerContentRightPrepend>
        <CalendarSearch class="min-w-0 flex-1 tablet:w-80 tablet:flex-none" @select="handleSearchSelect" />
      </template>
      <template #headerContentRightAppend>
        <SupaButton
          outline
          icon="lucide:refresh-cw"
          :loading="isRefreshing"
          :ui="{ button: 'shrink-0 border-border text-foreground hover:bg-placeholder/10 max-tablet:px-2.5', icon: 'size-4' }"
          data-testid="calendar-refresh"
          :aria-label="isRefreshing ? 'Syncing events' : 'Sync events'"
          @click="refreshEvents"
          v-bind="trackClick('calendar_sync')"
        >
          <span class="max-tablet:sr-only">{{ isRefreshing ? 'Syncing events...' : 'Sync events' }}</span>
        </SupaButton>
      </template>
    </ScheduleXCalendar>
  </div>
</template>

<style scoped>
/* Give Schedule-X a bounded height so its own view container scrolls the grid
   and the calendar header and week header stay in view. */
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
