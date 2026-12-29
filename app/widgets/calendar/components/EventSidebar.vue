<script setup lang="ts">
import { EventActions, EventDetailsPanel, EventNoteTile, INTERNAL_SOURCE_ID, RepeatField, firstDayOf, sourceIdOf, useCalendarFiltersStore, useEventLinks } from '@entities/calendar'
import { TemplateModal, templateFromEvent, useEventTemplates, type TemplateForm } from '@features/event-templates'
import { usePriorities, useSources } from '@features/settings'
import { TabDetails } from '@features/notes'
import { latestRepeatUntil, toDateField } from '../helpers/template'
import { useEventSidebar } from '../composables/event-sidebar'
import { resolveAppPath } from '@shared/api/demo'
import { PRIORITY_ITEMS, priorityLabel } from '@shared/lib/priority'
import { ROUTES } from '@shared/constants/routes'
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'

const {
  activeMode,
  applyTemplate,
  changePriority,
  deleteLater,
  closeSidebar,
  deleteLinkedNote,
  deleting,
  dismissCancelled,
  dismissing,
  discardNoteDraft,
  duplicateEvent,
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
  setRepeat,
  showEvent,
  showFooter,
  sidebarTitle,
  submitLabel,
  unlinkNoteFromEvent,
} = useEventSidebar()

const route = useRoute()
const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
const calendarPath = computed(() => resolveAppPath(ROUTES.CALENDAR))
const isOnCalendar = computed(() => route.path.replace(/\/$/, '') === calendarPath.value)

const openInCalendar = () => {
  if (!selectedEvent.value) return
  navigateTo({
    path: calendarPath.value,
    query: { focus: selectedEvent.value.id, date: firstDayOf(selectedEvent.value) },
  })
}

const { sourceOf } = useSources()
const { templates, load: loadTemplates } = useEventTemplates()
const templateId = ref('')
const templateToSave = ref<TemplateForm | null>(null)
const isNew = computed(() => activeMode.value === 'create')

watch(isNew, (value) => {
  templateId.value = ''
  if (value) void loadTemplates()
}, { immediate: true })

const pickTemplate = (id: unknown) => {
  templateId.value = String(id)
  const template = templates.value.find((candidate) => candidate.id === id)
  if (template) void applyTemplate(template)
}

const { defaultOf } = usePriorities()
const defaultPriority = computed(() => defaultOf(selectedEvent.value ? sourceIdOf(selectedEvent.value) : INTERNAL_SOURCE_ID))
const formPriority = computed({
  get: () => formData.value.priority || 'default',
  set: (value) => {
    formData.value.priority = value === 'default' ? '' : value
  },
})
const source = computed(() => (selectedEvent.value ? sourceOf(sourceIdOf(selectedEvent.value)) : undefined))
const { joinLinkOf, originalLinkOf } = useEventLinks()
const showsActions = computed(() => {
  const event = selectedEvent.value
  if (!event || isEditable.value || isNotePanelOpen.value || loading.value) return false
  return event.source === 'internal' || event.cancelled || !eventNotes.value.length || !isOnCalendar.value || Boolean(originalLinkOf(event) ?? joinLinkOf(event))
})

const filtersStore = useCalendarFiltersStore()

const showPerson = async (person: string) => {
  await closeSidebar()
  filtersStore.clearFilters()
  filtersStore.setFilter({ person })
  filtersStore.setAsList(true)
  if (!isOnCalendar.value) await navigateTo(calendarPath.value)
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
    main-title="Note"
    :main-subtitle="`For ${eventPreviewTitle}`"
    :loading
    loading-text="Loading event..."
    :show-footer="showFooter"
    :saving
    :submit-label="submitLabel"
    context-width="420px"
    :context-class="isMobile && !isEditable ? 'hidden' : ''"
    @submit="handleSubmit"
    @cancel="handleCancel"
  >
    <template #main-actions>
      <SupaDropdown
        :items="noteActionItems"
        :ui="{ trigger: 'w-9 h-9 min-w-9 pointer-coarse:size-11 pointer-coarse:min-w-11 p-0 justify-center border-none shadow-none!', menuContent: 'z-1000' }"
        @update:model-value="handleNoteAction"
      >
        <template #menuTrigger>
          <SupaIcon size="sm" name="pepicons-pencil:dots-y" />
        </template>
      </SupaDropdown>
    </template>

    <template #main>
      <TabDetails
        v-model:title="formData.noteTitle"
        v-model:content="formData.noteContent"
        :title-error="noteTitleError"
        class="px-0! pb-0! flex-1"
      />
    </template>

    <template #context>
      <form v-if="isEditable" class="flex min-w-0 flex-col gap-4" @submit.prevent="handleSubmit">
        <SupaDropdown
          v-if="isNew && templates.length"
          :model-value="templateId"
          label="Template"
          placeholder="Start from a template"
          :items="templates.map(({ id, name }) => ({ value: id, label: name }))"
          menu-align="start"
          :ui="{ trigger: 'w-full pointer-coarse:min-h-11', menuContent: 'z-1000', itemsList: 'max-h-72' }"
          test-id="event-template"
          @update:model-value="pickTemplate"
        />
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
          <p v-if="errorMessages.time" class="col-span-2 text-sm text-error" role="alert" data-testid="event-time-error">
            {{ errorMessages.time }}
          </p>
        </div>

        <div v-if="isNew" class="space-y-2">
          <RepeatField :model-value="formData.repeat" @update:model-value="setRepeat" :start="formData.date.start" />
          <div v-if="formData.repeat" class="flex items-center justify-between gap-3">
            <label for="event-repeat-until" class="text-sm font-medium text-foreground">Last day</label>
            <input
              id="event-repeat-until"
              v-model="formData.repeatUntil"
              type="date"
              required
              :min="formData.date.start && toDateField(formData.date.start)"
              :max="formData.date.start && latestRepeatUntil(formData.date.start, formData.repeat)"
              class="block min-h-9 min-w-0 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
              data-testid="event-repeat-until"
            />
          </div>
          <p v-if="errorMessages.repeat" class="text-sm text-error" role="alert" data-testid="event-repeat-error">{{ errorMessages.repeat }}</p>
        </div>
        <p v-else-if="selectedEvent?.repeats" class="text-sm text-black/60" data-testid="event-one-date">You are changing this date only.</p>

        <SupaDropdown
          v-model="formPriority"
          label="Priority"
          :items="[...PRIORITY_ITEMS, { value: 'default', label: `Default (${priorityLabel(defaultPriority).toLowerCase()})` }]"
          menu-align="start"
          :ui="{ trigger: 'w-full pointer-coarse:min-h-11', menuContent: 'z-1000' }"
          test-id="event-form-priority"
        />

        <div v-if="eventNotes.length && !isNotePanelOpen" class="space-y-2 border-t border-border pt-3">
          <p class="text-sm font-medium text-foreground">Linked notes</p>
          <EventNoteTile
            v-for="note in eventNotes"
            :key="note.id"
            :note="note"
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

      <EventDetailsPanel
        v-else
        :selected-event="selectedEvent"
        :event-notes="eventNotes"
        :source="source"
        :default-priority="defaultPriority"
        :open-note-id="isNotePanelOpen ? formData.noteId : null"
        :show-add-note="!isNotePanelOpen"
        @note-click="openNote"
        @add-note="openNotePanel"
        @show-person="showPerson"
        @show-event="showEvent"
        @set-priority="changePriority"
      />
    </template>

    <template v-if="showsActions && selectedEvent" #footer>
      <EventActions
        :event="selectedEvent"
        :is-on-calendar="isOnCalendar"
        :has-notes="eventNotes.length > 0"
        :deleting
        :dismissing
        @edit="openEdit"
        @delete="handleDelete"
        @delete-later="deleteLater"
        @save-template="templateToSave = templateFromEvent(selectedEvent)"
        @duplicate="duplicateEvent"
        @dismiss="dismissCancelled"
        @add-note="openNotePanel"
        @show-in-calendar="openInCalendar"
      />
    </template>
  </SupaSplitSidebar>

  <TemplateModal v-if="templateToSave" :template="templateToSave" @close="templateToSave = null" />
</template>
