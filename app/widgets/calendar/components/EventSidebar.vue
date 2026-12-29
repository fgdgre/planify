<script setup lang="ts">
import { EventActions, EventDetailsPanel, INTERNAL_SOURCE_ID, firstDayOf, sourceIdOf, useCalendarFiltersStore, useCalendarStore, useEventLinks } from '@entities/calendar'
import { TemplateModal, templateFromEvent, useEventTemplates, type TemplateForm } from '@features/event-templates'
import { usePriorities, useSources } from '@features/settings'
import { TabDetails } from '@features/notes'
import { applyTime } from '../helpers/event-time'
import EventForm from './EventForm.vue'
import { useEventSidebar } from '../composables/event-sidebar'
import { resolveAppPath } from '@shared/api/demo'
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

const { setNewEvent } = useCalendarStore()

watch([isNew, formData], () => {
  const { all_day: allDay, date: { start, end }, startTime, endTime, title } = formData.value
  const isShown = isNew.value && !allDay && start && end && startTime && endTime
  setNewEvent(isShown ? { title, start: applyTime(start, startTime), end: applyTime(end, endTime) } : null)
}, { deep: true })

const pickTemplate = (id: unknown) => {
  templateId.value = String(id)
  const template = templates.value.find((candidate) => candidate.id === id)
  if (template) void applyTemplate(template)
}

const { defaultOf } = usePriorities()
const defaultPriority = computed(() => defaultOf(selectedEvent.value ? sourceIdOf(selectedEvent.value) : INTERNAL_SOURCE_ID))
const formKey = computed(() => `${activeMode.value}-${selectedEvent.value?.id ?? ''}-${templateId.value}`)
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
    :clear-overlay="isNew"
    :saving
    :submit-label="submitLabel"
    context-width="min(380px, 45%)"
    main-class="min-[1024px]:px-12 min-[1024px]:py-9"
    expanded-wrapper-class="w-[calc(100vw-50px)] max-w-[calc(100vw-50px)] min-[1024px]:w-[80vw] min-[1024px]:max-w-[80vw]"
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

    <template v-if="isNew && templates.length" #context-actions>
      <SupaDropdown
        :model-value="templateId"
        :items="templates.map(({ id, name }) => ({ value: id, label: name, icon: 'lucide:layout-template' }))"
        no-shadow
        :ui="{ trigger: 'min-h-9 border-0 bg-transparent px-2 pointer-coarse:min-h-11', menuContent: 'z-1000 max-w-72', itemsList: 'max-h-72' }"
        test-id="event-template"
        @update:model-value="pickTemplate"
      >
        <template #menuTrigger>
          <SupaIcon name="lucide:layout-template" :ui="{ icon: 'size-4 shrink-0 text-black/60' }" />
          <span class="max-w-36 truncate text-sm">{{ templates.find(({ id }) => id === templateId)?.name ?? 'Template' }}</span>
          <SupaIcon name="heroicons:chevron-down" :ui="{ icon: 'size-3.5 shrink-0 text-black/50' }" />
        </template>
      </SupaDropdown>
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
        :is-one-date="!isNew && Boolean(selectedEvent?.repeats)"
        :notes="isNotePanelOpen ? [] : eventNotes"
        :can-add-note="!isNotePanelOpen"
        :default-priority="defaultPriority"
        @submit="handleSubmit"
        @set-repeat="setRepeat"
        @open-note="openNote"
        @add-note="openNotePanel"
      />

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
