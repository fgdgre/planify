<script setup lang="ts">
import { EventDetailsPanel, EventNoteTile } from '@entities/calendar'
import { TabDetails } from '@features/notes'
import { useEventSidebar } from '../composables/event-sidebar'
import { resolveAppPath } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'

const {
  closeSidebar,
  deleteLinkedNote,
  deleting,
  dismissCancelled,
  dismissing,
  discardNoteDraft,
  errorMessages,
  eventNotes,
  eventPreviewTitle,
  formData,
  handleDelete,
  handleSubmit,
  isEditable,
  isNotePanelOpen,
  isOpen,
  loading,
  linkNoteToAnotherEvent,
  moveNoteToAnotherEvent,
  noteTitleError,
  openEdit,
  openNote,
  openNotePanel,
  saving,
  selectedEvent,
  showFooter,
  sidebarTitle,
  submitLabel,
  unlinkNoteFromEvent,
} = useEventSidebar()

const route = useRoute()
const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
const calendarPath = computed(() => resolveAppPath(ROUTES.CALENDAR))
const isOnCalendar = computed(() => route.path === calendarPath.value)

const toLocalDate = (iso: string) => {
  const date = new Date(iso.replace(/\[.*\]$/, ''))
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const openInCalendar = () => {
  if (!selectedEvent.value) return
  navigateTo({
    path: calendarPath.value,
    query: { focus: selectedEvent.value.id, date: toLocalDate(selectedEvent.value.start_at) },
  })
}

const handleCancel = () => {
  if (!isEditable.value && isNotePanelOpen.value) return discardNoteDraft()
  return closeSidebar()
}

const noteActionItems = computed(() => {
  const items = [
    { value: 'discard', label: 'Discard', icon: 'heroicons:arrow-uturn-left' },
  ]
  if (formData.value.noteId) {
    items.push(
      { value: 'link', label: 'Link to another event', icon: 'heroicons:link' },
      { value: 'move', label: 'Move to another event', icon: 'heroicons:arrows-right-left' },
      { value: 'unlink', label: 'Unlink from this event', icon: 'heroicons:link-slash' },
      { value: 'delete', label: 'Delete note', icon: 'heroicons:trash' },
    )
  }
  return items
})

const handleNoteAction = (action: unknown) => {
  if (typeof action !== 'string') return
  switch (action) {
    case 'discard': return discardNoteDraft()
    case 'link': return linkNoteToAnotherEvent()
    case 'move': return moveNoteToAnotherEvent()
    case 'unlink': return unlinkNoteFromEvent()
    case 'delete': return deleteLinkedNote()
  }
}
</script>

<template>
  <SupaSplitSidebar
    v-model="isOpen"
    :expanded="isNotePanelOpen"
    :title="sidebarTitle"
    :loading
    loading-text="Loading event..."
    :show-footer="showFooter"
    :saving
    :submit-label="submitLabel"
    context-width="520px"
    @submit="handleSubmit"
    @cancel="handleCancel"
  >
    <template #main>
      <div class="flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-sm font-medium text-foreground">Linked note</p>
          <p class="truncate text-xs text-placeholder">
            Will be linked to {{ eventPreviewTitle }}
          </p>
        </div>

        <SupaDropdown
          :items="noteActionItems"
          :ui="{ trigger: 'w-9 h-9 min-w-9 pointer-coarse:size-11 pointer-coarse:min-w-11 p-0 justify-center border-none shadow-none!', menuContent: 'z-1000' }"
          @update:model-value="handleNoteAction"
        >
          <template #menuTrigger>
            <SupaIcon size="sm" name="pepicons-pencil:dots-y" />
          </template>
        </SupaDropdown>
      </div>

      <TabDetails
        v-model:title="formData.noteTitle"
        v-model:content="formData.noteContent"
        :title-error="noteTitleError"
        class="px-0! pb-0! flex-1"
      />
    </template>

    <template #context>
      <form v-if="isEditable" class="flex min-w-0 flex-col gap-4" @submit.prevent="handleSubmit">
        <SupaInput
          v-model="formData.title"
          label="Title"
          placeholder="Event title"
          :error-message="errorMessages.title"
          :highlight-error="!!errorMessages.title"
          auto-focus
        />

        <SupaTextarea
          v-model="formData.description"
          label="Description"
          placeholder="Add a description..."
          resizable
          :ui="{ textarea: 'min-h-[140px]' }"
        />

        <SupaInput
          v-model="formData.location"
          label="Location"
          placeholder="Add a location..."
        />

        <div class="flex items-center gap-2">
          <SupaSwitch v-model="formData.all_day" label="All day" />
        </div>

        <SupaDatePickerRange
          v-model="formData.date"
          label="Date"
          :error-message="errorMessages.date"
          :highlight-error="!!errorMessages.date"
          :ui="{ modal: 'z-100' }"
        />

        <div v-if="!formData.all_day" class="grid grid-cols-2 gap-3">
          <div class="min-w-0 space-y-1.5">
            <label class="text-sm font-medium text-foreground">Start time</label>
            <input
              v-model="formData.startTime"
              type="time"
              class="block w-full min-w-0 min-h-9 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div class="min-w-0 space-y-1.5">
            <label class="text-sm font-medium text-foreground">End time</label>
            <input
              v-model="formData.endTime"
              type="time"
              class="block w-full min-w-0 min-h-9 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>

        <div v-if="eventNotes.length && !isNotePanelOpen" class="space-y-2 border-t border-border pt-3">
          <p class="text-sm font-medium text-foreground">Linked notes</p>
          <EventNoteTile
            v-for="note in eventNotes"
            :key="note.id"
            :note="note"
            clickable
            :expand-inline="isMobile"
            @open="openNote"
          />
        </div>

        <SupaTabButton
          v-if="!isNotePanelOpen"
          label="Add note"
          :tab-filled="false"
          :active-tab="false"
          class="w-full flex-none"
          @click="openNotePanel"
        >
          <div class="flex items-center justify-between gap-2">
            <p>Add note</p>
            <SupaIcon name="heroicons:plus" />
          </div>
        </SupaTabButton>
      </form>

      <template v-else>
        <EventDetailsPanel
          :selected-event="selectedEvent"
          :event-notes="eventNotes"
          clickable-notes
          :expand-notes-inline="isMobile"
          :show-add-note="!isNotePanelOpen"
          show-actions
          :deleting
          :dismissing
          @edit="openEdit"
          @delete="handleDelete"
          @dismiss="dismissCancelled"
          @note-click="openNote"
          @add-note="openNotePanel"
        >
          <template #after-add-note>
            <SupaTabButton
              v-if="!isOnCalendar"
              label="Show in calendar"
              :tab-filled="false"
              :active-tab="false"
              class="w-full flex-none"
              data-testid="event-open-in-calendar"
              @click="openInCalendar"
            >
              <div class="flex items-center justify-between gap-2">
                <p>Show in calendar</p>
                <SupaIcon name="lucide:calendar-search" size="xs" />
              </div>
            </SupaTabButton>
          </template>
        </EventDetailsPanel>
      </template>
    </template>
  </SupaSplitSidebar>
</template>
