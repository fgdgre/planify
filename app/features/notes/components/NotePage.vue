<script setup lang="ts">
import { dayToDate, firstDayOf, sourceIdOf, startOf, type CalendarEventDisplay } from '@entities/calendar'
import { trackClick } from '@shared/lib/analytics'
import { timeOf } from '@shared/lib/clock'
import NoteActions from './NoteActions.vue'
import TabDetails from './TabDetails.vue'
import TabLinkedEvent from './TabLinkedEvent.vue'
import { useNoteSidebar } from '../composables/note-sidebar'

defineProps<{ colorOf: (sourceId: string) => string | undefined }>()

const route = useRoute()
const router = useRouter()

const {
  activeMode,
  discardChanges,
  discardEventPicker,
  eventItems,
  eventPickerOpen,
  eventsForSelectedDate,
  eventsLoading,
  formData,
  handleSubmit,
  isDirty,
  isOpen,
  lastActivityText,
  linkedEvents,
  loading,
  onMonthChange,
  openEventPicker,
  removeLinkedEvent,
  removeNote,
  saving,
  selectedDate,
  selectedEventId,
  titleError,
} = useNoteSidebar({ inPage: true })

const whenOf = (event: CalendarEventDisplay) => {
  const day = dayToDate(firstDayOf(event)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
  return event.all_day ? day : `${day}, ${timeOf(startOf(event))}`
}

const openEvent = (eventId: string) => router.replace({ query: { ...route.query, noteId: undefined, noteAction: undefined, eventId } })
</script>

<template>
  <div v-if="!isOpen" class="flex h-full items-center justify-center p-10 text-center text-sm text-black/60" data-testid="note-page-empty">
    Choose a note on the left, or create a new one.
  </div>

  <div v-else class="flex h-full min-w-0 flex-col" data-testid="note-page">
    <div class="flex h-14 shrink-0 items-center justify-between gap-3 pr-4 pl-6 desk:pl-12">
      <p class="truncate text-sm text-black/60" role="status" data-testid="note-page-state">
        {{ activeMode === 'create' ? 'New note' : isDirty ? 'Not saved yet' : lastActivityText }}
      </p>
      <div class="flex shrink-0 items-center gap-1">
        <template v-if="isDirty || activeMode === 'create'">
          <SupaButton variant="transparent" size="sm" :disabled="saving" test-id="note-page-discard" @click="discardChanges">
            {{ activeMode === 'create' ? 'Cancel' : 'Discard' }}
          </SupaButton>
          <SupaButton color="primary" size="sm" :loading="saving" test-id="note-page-save" v-bind="trackClick('note_save')" @click="handleSubmit">
            {{ activeMode === 'create' ? 'Create' : 'Save' }}
          </SupaButton>
        </template>
        <NoteActions v-if="activeMode !== 'create'" @delete="removeNote" />
      </div>
    </div>

    <div v-if="loading" class="flex flex-1 items-center justify-center text-sm text-placeholder">Loading note...</div>

    <div v-else class="flex min-h-0 flex-1">
      <div class="flex min-w-0 flex-1 flex-col gap-4 px-6 pt-2 pb-6 desk:px-12">
        <div class="flex flex-wrap items-center gap-2" data-testid="note-page-events">
          <span v-for="event in linkedEvents" :key="event.id" class="flex min-h-8 max-w-full items-center rounded-full border border-border pl-3 text-[13px]" data-testid="note-linked-event">
            <span class="mr-2 size-2 shrink-0 rounded-full" :style="{ backgroundColor: colorOf(sourceIdOf(event)) }" />
            <button type="button" class="min-w-0 cursor-pointer truncate hover:underline" @click="openEvent(event.id)">{{ event.title }}, {{ whenOf(event) }}</button>
            <button type="button" class="flex size-8 shrink-0 cursor-pointer items-center justify-center text-black/45 hover:text-foreground" :aria-label="`Unlink ${event.title}`" @click="removeLinkedEvent(event.id)">
              <SupaIcon name="lucide:x" :ui="{ icon: 'size-3.5' }" />
            </button>
          </span>
          <button
            type="button"
            class="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] text-black/60 hover:bg-foreground/5 hover:text-foreground"
            data-testid="note-add-event"
            v-bind="trackClick('note_link_event')"
            @click="eventPickerOpen ? discardEventPicker() : openEventPicker()"
          >
            <SupaIcon name="lucide:calendar-plus" :ui="{ icon: 'size-3.5 shrink-0' }" />
            Link to an event
          </button>
        </div>

        <TabDetails
          :key="activeMode === 'create' ? 'create' : String(route.query.noteId)"
          v-model:title="formData.title"
          v-model:content="formData.content"
          :title-error="titleError"
          :auto-focus="activeMode === 'create'"
        />
      </div>

      <aside v-if="eventPickerOpen" class="flex w-[340px] shrink-0 flex-col overflow-y-auto border-l border-border pt-2" aria-label="Choose an event">
        <div class="flex items-center justify-between px-4 pb-2">
          <p class="text-sm font-medium">Choose an event</p>
          <SupaButton variant="transparent" size="sm" @click="discardEventPicker">Close</SupaButton>
        </div>
        <TabLinkedEvent
          v-model:selected-event-id="selectedEventId"
          v-model:selected-date="selectedDate"
          :event-items="eventItems"
          :loading="eventsLoading"
          :events-for-selected-date="eventsForSelectedDate"
          @month-change="onMonthChange"
        />
      </aside>
    </div>
  </div>
</template>
