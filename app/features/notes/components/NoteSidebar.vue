<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { dayToDate, firstDayOf, startOf } from '@entities/calendar'
import NoteActions from './NoteActions.vue'
import TabDetails from './TabDetails.vue'
import TabLinkedEvent from './TabLinkedEvent.vue'
import { useNoteSidebar } from '../composables/note-sidebar'
import { timeOf } from '@shared/lib/clock'
import type { CalendarEventDisplay } from '@entities/calendar'

const route = useRoute()
const router = useRouter()

const whenOf = (event: CalendarEventDisplay) => {
  const day = dayToDate(firstDayOf(event)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  return event.all_day ? day : `${day}, ${timeOf(startOf(event))}`
}

const openEvent = (id: string) => router.replace({ query: { ...route.query, noteId: undefined, noteAction: undefined, eventId: id, eventNoteId: String(route.query.noteId ?? '') || undefined } })

const {
  activeMode,
  removeNote,
  requestClose,
  discardEventPicker,
  eventItems,
  eventPickerOpen,
  eventsForSelectedDate,
  eventsLoading,
  formData,
  handleSubmit,
  isEditable,
  isOpen,
  lastActivityText,
  linkedEvents,
  linkedEventLoading,
  loading,
  onMonthChange,
  openEventPicker,
  removeLinkedEvent,
  saving,
  selectedDate,
  selectedEventId,
  sidebarTitle,
  titleError,
} = useNoteSidebar()
</script>

<template>
  <SupaSplitSidebar
    :model-value="isOpen"
    expanded
    :title="linkedEvents.length > 1 ? `Events (${linkedEvents.length})` : 'Event'"
    :main-title="sidebarTitle"
    :main-subtitle="lastActivityText"
    :loading
    loading-text="Loading note..."
    show-footer
    :saving
    :submit-label="activeMode === 'create' ? 'Create' : 'Save'"
    context-width="min(380px, 45%)"
    expanded-wrapper-class="w-[calc(100vw-50px)] max-w-[calc(100vw-50px)] min-[1024px]:w-[80vw] min-[1024px]:max-w-[80vw]"
    @submit="handleSubmit"
    @cancel="requestClose"
    @update:model-value="(open) => !open && requestClose()"
  >
    <template v-if="activeMode !== 'create'" #main-actions>
      <NoteActions @delete="removeNote" />
    </template>

    <template #main>
      <TabDetails
        v-model:title="formData.title"
        v-model:content="formData.content"
        :title-error="titleError"
        :readonly="!isEditable"
        auto-focus
      />
    </template>

    <template #context-actions>
      <SupaButton
        v-if="eventPickerOpen"
        size="sm"
        variant="transparent"
        @click="discardEventPicker"
      >
        Discard
      </SupaButton>

      <SupaButton
        v-else-if="linkedEvents.length && isEditable"
        size="sm"
        variant="transparent"
        data-testid="note-add-event"
        @click="openEventPicker()"
        v-bind="trackClick('note_link_event')"
      >
        Add event
      </SupaButton>
    </template>

    <template #context>
      <div v-if="linkedEventLoading" class="text-sm text-placeholder">
        Loading events...
      </div>

      <TabLinkedEvent
        v-else-if="eventPickerOpen"
        v-model:selected-event-id="selectedEventId"
        v-model:selected-date="selectedDate"
        :event-items="eventItems"
        :loading="eventsLoading"
        :events-for-selected-date="eventsForSelectedDate"
        class="px-0"
        @month-change="onMonthChange"
      />

      <div v-else-if="linkedEvents.length" class="flex flex-col gap-3">
        <div
          v-for="event in linkedEvents"
          :key="event.id"
          class="flex flex-col gap-2 rounded-md border border-border p-3"
          data-testid="note-linked-event"
        >
          <button type="button" class="cursor-pointer text-left" @click="openEvent(event.id)">
            <span class="block font-medium wrap-anywhere hover:underline">{{ event.title }}</span>
            <span class="block text-sm text-black/60">{{ whenOf(event) }}</span>
          </button>

          <div v-if="isEditable" class="flex items-center justify-end gap-2">
            <SupaButton size="sm" variant="transparent" @click="removeLinkedEvent(event.id)">
              Remove
            </SupaButton>
            <SupaButton size="sm" variant="transparent" @click="openEventPicker(event.id)">
              Change event
            </SupaButton>
          </div>
        </div>
      </div>

      <div v-else class="flex flex-col gap-3 rounded-md border border-dashed border-border p-4">
        <p class="text-sm text-placeholder">No event linked to this note.</p>
        <SupaButton
          :color="isEditable ? 'primary' : undefined"
          :outline="!isEditable"
          stretch="width"
          @click="openEventPicker()"
          v-bind="trackClick('note_link_event')"
        >
          Add event
        </SupaButton>
      </div>
    </template>
  </SupaSplitSidebar>
</template>
