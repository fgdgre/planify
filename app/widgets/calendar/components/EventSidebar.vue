<script setup lang="ts">
import { EventActions, EventDetailsPanel, INTERNAL_SOURCE_ID, firstDayOf, sourceIdOf, useCalendarFiltersStore, useCalendarStore, useEventLinks } from '@entities/calendar'
import { TemplateManager, templateFromEvent, useEventTemplates, type TemplateForm } from '@features/event-templates'
import { usePriorities, useSources } from '@features/settings'
import { TabDetails } from '@features/notes'
import { applyTime } from '../helpers/event-time'
import { templateFromForm } from '../helpers/template-from-form'
import EventForm from './EventForm.vue'
import TemplateSidebar from './TemplateSidebar.vue'
import { useEventSidebar } from '../composables/event-sidebar'
import { resolveAppPath } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'

const {
  activeMode,
  applyTemplate,
  changePriority,
  deleteLater,
  closeNote,
  closeSidebar,
  requestClose,
  deleteLinkedNote,
  deleting,
  dismissCancelled,
  dismissing,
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
  moveTo,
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
  takePriority,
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
const editedTemplate = ref<TemplateForm | null>(null)
const isManagingTemplates = ref(false)
const returnsToTemplates = ref(false)

const editTemplate = (template: TemplateForm, fromList = false) => {
  returnsToTemplates.value = fromList
  isManagingTemplates.value = false
  editedTemplate.value = template
}

const leaveTemplate = () => {
  editedTemplate.value = null
  isManagingTemplates.value = returnsToTemplates.value
}

const EXPANDED = 'w-[calc(100vw-50px)] max-w-[calc(100vw-50px)] min-[1024px]:w-[80vw] min-[1024px]:max-w-[80vw]'
const isNew = computed(() => activeMode.value === 'create')

watch(isNew, (value) => {
  templateId.value = ''
  if (value) void loadTemplates()
}, { immediate: true })

const calendarStore = useCalendarStore()
const { setNewEvent } = calendarStore

watch(() => calendarStore.newEventMove, (period) => {
  if (period && isNew.value) moveTo(period)
})

watch([isNew, formData], () => {
  const { all_day: allDay, date: { start, end }, startTime, endTime, title } = formData.value
  const isShown = isNew.value && !allDay && start && end && startTime && endTime
  setNewEvent(isShown ? { title, start: applyTime(start, startTime), end: applyTime(end, endTime) } : null)
}, { deep: true })

const pickTemplate = (id: unknown) => {
  templateId.value = String(id)
  const template = templates.value.find((candidate) => candidate.id === id)
  if (!template) return
  isNoteInFront.value = !isMobile.value
  void applyTemplate(template)
}

const { defaultOf, priorityOf } = usePriorities()
const defaultPriority = computed(() => defaultOf(selectedEvent.value ? sourceIdOf(selectedEvent.value) : INTERNAL_SOURCE_ID))
const formKey = computed(() => `${activeMode.value}-${selectedEvent.value?.id ?? ''}`)
const source = computed(() => (selectedEvent.value ? sourceOf(sourceIdOf(selectedEvent.value)) : undefined))
const { joinLinkOf, originalLinkOf } = useEventLinks()
const showsActions = computed(() => {
  const event = selectedEvent.value
  if (!event || isEditable.value || isNotePanelOpen.value || loading.value) return false
  return event.source === 'internal' || event.cancelled || !eventNotes.value.length || !isOnCalendar.value || Boolean(originalLinkOf(event) ?? joinLinkOf(event))
})

const filtersStore = useCalendarFiltersStore()

const showPerson = async (person: string) => {
  await requestClose()
  if (isOpen.value) return
  filtersStore.clearFilters()
  filtersStore.setFilter({ person })
  filtersStore.setAsList(true)
  if (!isOnCalendar.value) await navigateTo(calendarPath.value)
}

const handleCancel = () => {
  if (!isEditable.value && isNotePanelOpen.value) return closeNote()
  return requestClose()
}

const NOTE_ACTIONS = [
  { value: 'link', label: 'Link to another event', icon: 'heroicons:link' },
  { value: 'move', label: 'Move to another event', icon: 'heroicons:arrows-right-left' },
  { value: 'unlink', label: 'Unlink from this event', icon: 'heroicons:link-slash' },
  { value: 'delete', label: 'Delete note', icon: 'heroicons:trash' },
]

const isNoteInFront = ref(true)
const isNoteShown = computed(() => isNotePanelOpen.value && (!isMobile.value || !isEditable.value || isNoteInFront.value))

watch(isNotePanelOpen, (open) => {
  if (!open) isNoteInFront.value = true
})

watch(errorMessages, (errors) => {
  if (Object.keys(errors).length) isNoteInFront.value = false
})

watch(noteTitleError, (error) => {
  if (error) isNoteInFront.value = true
})

const showNote = () => {
  isNoteInFront.value = true
}

const addNote = async () => {
  showNote()
  await openNotePanel()
}

const backToEvent = () => {
  if (!isEditable.value) return closeNote()
  isNoteInFront.value = false
}

const handleNoteAction = (action: unknown) => {
  if (typeof action !== 'string') return
  switch (action) {
    case 'link': return linkNoteToAnotherEvent()
    case 'move': return moveNoteToAnotherEvent()
    case 'unlink': return unlinkNoteFromEvent()
    case 'delete': return deleteLinkedNote()
  }
}
</script>

<template>
  <SupaSplitSidebar
    :model-value="isOpen && !editedTemplate"
    :expanded="isNoteShown"
    :title="sidebarTitle"
    main-title="Note"
    :main-subtitle="`For ${eventPreviewTitle}`"
    :loading
    loading-text="Loading event..."
    :show-footer="showFooter"
    :saving
    :submit-label="submitLabel"
    context-width="min(380px, 45%)"
    :expanded-wrapper-class="EXPANDED"
    :context-class="isMobile ? 'hidden' : ''"
    @update:model-value="(open) => !open && requestClose()"
    @submit="handleSubmit"
    @cancel="handleCancel"
  >
    <template v-if="isMobile" #main-leading>
      <SupaButton icon="lucide:arrow-left" variant="transparent" aria-label="Back to the event" test-id="note-back" :ui="{ button: '-ml-2 px-2', icon: 'size-5 text-foreground' }" @click="backToEvent" />
    </template>

    <template #main-actions>
      <SupaDropdown
        v-if="formData.noteId"
        :items="NOTE_ACTIONS"
        :ui="{ trigger: 'w-9 h-9 min-w-9 pointer-coarse:size-11 pointer-coarse:min-w-11 p-0 justify-center border-none shadow-none!', menuContent: 'z-1000' }"
        @update:model-value="handleNoteAction"
      >
        <template #menuTrigger>
          <span class="sr-only">More</span>
          <SupaIcon size="sm" name="pepicons-pencil:dots-y" />
        </template>
      </SupaDropdown>
      <SupaButton v-if="!isMobile" icon="heroicons:x-mark" variant="transparent" aria-label="Close the note" test-id="note-close" :ui="{ button: 'px-2', icon: 'size-5 text-foreground' }" @click="closeNote" />
    </template>

    <template #main>
      <TabDetails
        v-model:title="formData.noteTitle"
        v-model:content="formData.noteContent"
        :title-error="noteTitleError"
      />
    </template>

    <template #context>
      <EventForm
        v-if="isEditable"
        :key="formKey"
        v-model="formData"
        :errors="errorMessages"
        :is-new="isNew"
        :event="isNew ? null : selectedEvent"
        :is-one-date="!isNew && Boolean(selectedEvent?.repeats)"
        :notes="isNotePanelOpen ? [] : eventNotes"
        :has-open-note="isNotePanelOpen"
        :default-priority="defaultPriority"
        :templates="templates"
        :template-id="templateId"
        @pick-template="pickTemplate"
        @move="moveTo"
        @new-template="editTemplate(templateFromForm(formData))"
        @manage-templates="isManagingTemplates = true"
        @submit="handleSubmit"
        @set-repeat="setRepeat"
        @open-note="(note) => { showNote(); void openNote(note) }"
        @add-note="addNote"
        @show-note="showNote"
        @close-note="closeNote"
      />

      <EventDetailsPanel
        v-else
        :selected-event="selectedEvent"
        :event-notes="eventNotes"
        :source="source"
        :default-priority="defaultPriority"
        :priority-of="priorityOf"
        :open-note-id="isNotePanelOpen ? formData.noteId : null"
        :show-add-note="!isNotePanelOpen"
        @note-click="openNote"
        @add-note="openNotePanel"
        @show-person="showPerson"
        @show-event="showEvent"
        @set-priority="changePriority"
        @preferred="takePriority"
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
        @save-template="editTemplate(templateFromEvent(selectedEvent))"
        @duplicate="duplicateEvent"
        @dismiss="dismissCancelled"
        @add-note="openNotePanel"
        @show-in-calendar="openInCalendar"
      />
    </template>
  </SupaSplitSidebar>

  <TemplateManager v-if="isManagingTemplates" @close="isManagingTemplates = false" @edit="(template) => editTemplate(template, true)" />
  <TemplateSidebar v-if="editedTemplate" :template="editedTemplate" :expanded-class="EXPANDED" @close="leaveTemplate" />
</template>
