<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { dayToDate, firstDayOf, startOf } from '@entities/calendar'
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
  closeSidebar,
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
    v-model="isOpen"
    expanded
    :title="sidebarTitle"
    :subtitle="lastActivityText"
    :loading
    loading-text="Loading note..."
    show-footer
    :saving
    :submit-label="activeMode === 'create' ? 'Create' : 'Save'"
    context-width="420px"
    @submit="handleSubmit"
    @cancel="closeSidebar"
  >
    <template #main>
      <SupaInput
        v-model="formData.title"
        label="Title"
        placeholder="Note title"
        :readonly="!isEditable"
        :error-message="titleError"
        :highlight-error="!!titleError"
        auto-focus
      />

      <div class="border-t border-border" />

      <SupaRichTextarea
        v-model="formData.content"
        label="Description"
        placeholder="Write your note..."
        :readonly="!isEditable"
        :ui="{ wrapper: 'flex-1 min-h-0', editor: 'min-h-[360px]' }"
      />
    </template>

    <template #context>
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-medium text-foreground">
          {{ linkedEvents.length > 1 ? `Events (${linkedEvents.length})` : 'Event' }}
        </p>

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
      </div>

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
