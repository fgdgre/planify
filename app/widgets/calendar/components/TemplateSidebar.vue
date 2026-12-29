<script setup lang="ts">
import { TabDetails } from '@features/notes'
import { lengthItems, templateErrors, templateTime, TemplateNotePicker, useEventTemplates, type TemplateForm } from '@features/event-templates'
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'
import { useDiscardQuestion, useUnsavedGuard } from '@shared/lib/unsaved'
import EventFields from './EventFields.vue'
import EventFormNote from './EventFormNote.vue'
import EventFormRow from './EventFormRow.vue'

const NOTE_LINK = 'min-h-9 cursor-pointer text-left text-sm text-black/55 max-tablet:text-base hover:text-foreground pointer-coarse:min-h-11'

const props = defineProps<{ template: TemplateForm; expandedClass: string }>()
const emit = defineEmits<{ close: [] }>()

const { save } = useEventTemplates()
const { ask } = useDiscardQuestion()
const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

const form = ref<TemplateForm>({ ...props.template })
const atStart = JSON.stringify(form.value)
const tried = ref(false)
const saving = ref(false)
const isNoteInFront = ref(false)

const errors = computed(() => (tried.value ? templateErrors(form.value) : {}))
const hasNoteText = computed(() => form.value.note === 'new')
const isNoteShown = computed(() => hasNoteText.value && (!isMobile.value || isNoteInFront.value))

const { mayLeave } = useUnsavedGuard({
  isDirty: () => JSON.stringify(form.value) !== atStart,
  staysOpen: () => false,
  onDiscard: () => emit('close'),
})

const requestClose = async () => {
  if (await mayLeave()) emit('close')
}

const setAllDay = (allDay: unknown) => {
  form.value.allDay = Boolean(allDay)
  form.value.minutes = allDay ? 1440 : 60
}

const writeNote = () => {
  form.value.note = 'new'
  isNoteInFront.value = true
}

const removeNote = async () => {
  if ((form.value.noteTitle || form.value.noteContent) && !(await ask())) return

  Object.assign(form.value, { note: 'none', noteTitle: '', noteContent: '' })
  isNoteInFront.value = false
}

const submit = async () => {
  tried.value = true
  if (Object.keys(errors.value).length) {
    isNoteInFront.value = false
    return
  }
  if (saving.value) return

  saving.value = true
  const isSaved = await save(form.value)
  saving.value = false
  if (isSaved) emit('close')
}
</script>

<template>
  <SupaSplitSidebar
    :model-value="true"
    :expanded="isNoteShown"
    :title="form.id ? 'Edit template' : 'New template'"
    main-title="Note"
    main-subtitle="For each event from this template"
    show-footer
    :saving
    submit-label="Save template"
    context-width="min(380px, 45%)"
    :expanded-wrapper-class="expandedClass"
    :context-class="isMobile ? 'hidden' : ''"
    @update:model-value="(open) => !open && requestClose()"
    @submit="submit"
    @cancel="requestClose"
  >
    <template v-if="isMobile" #main-leading>
      <SupaButton icon="lucide:arrow-left" variant="transparent" aria-label="Back to the template" test-id="note-back" :ui="{ button: '-ml-2 px-2', icon: 'size-5 text-foreground' }" @click="isNoteInFront = false" />
    </template>

    <template #main>
      <TabDetails v-model:title="form.noteTitle" v-model:content="form.noteContent" />
    </template>

    <template #context>
      <EventFields
        v-model="form"
        :errors="errors"
        :time-summary="templateTime(form)"
        default-priority="from Settings"
        can-repeat
        data-testid="template-form"
        @submit="submit"
        @set-repeat="(rule) => (form.repeat = rule)"
      >
        <template #first>
          <EventFormRow icon="lucide:layout-template" class="mb-3 border-t-0! border-b pt-0!">
            <SupaInput
              v-model="form.name"
              label="Template name"
              placeholder="Client call"
              :maxlength="100"
              :error-message="errors.name"
              no-shadow
              auto-focus
              test-id="template-name"
              :ui="{ wrapper: 'pt-2', label: 'mb-0 text-xs font-normal text-black/60', input: 'h-9 border-0 bg-transparent px-0 font-medium focus-visible:ring-0 pointer-coarse:h-11' }"
            />
          </EventFormRow>
        </template>

        <template #time>
          <div class="grid grid-cols-2 gap-3">
            <SupaDropdown
              :model-value="String(form.minutes)"
              label="Length"
              :items="lengthItems(form.allDay, form.minutes)"
              menu-align="start"
              :ui="{ trigger: 'w-full pointer-coarse:min-h-11', menuContent: 'z-1000' }"
              test-id="template-length"
              @update:model-value="(value) => (form.minutes = Number(value))"
            />
            <SupaInput v-if="!form.allDay" v-model="form.startTime" type="time" label="Usual start, if any" />
          </div>
          <SupaSwitch :model-value="form.allDay" label="All day" @update:model-value="setAllDay" />
        </template>

        <template #note>
          <template v-if="hasNoteText">
            <EventFormNote :title="form.noteTitle.trim() || 'Named after the event'" @show="isNoteInFront = true" @remove="removeNote" />
            <p class="pb-2 text-xs text-black/60">Every event gets its own note with this text. The date is added to the title.</p>
          </template>
          <div v-else-if="form.note === 'linked'" class="py-1.5">
            <TemplateNotePicker v-model="form.noteId" :error="errors.note" />
            <SupaButton variant="transparent" size="sm" test-id="template-note-none" :ui="{ button: 'px-0 text-primary-deep hover:underline pointer-coarse:min-h-11' }" @click="Object.assign(form, { note: 'none', noteId: null })">No note</SupaButton>
          </div>
          <div v-else class="flex flex-wrap gap-x-5">
            <button type="button" :class="NOTE_LINK" data-testid="template-note-new" @click="writeNote">Prepare a note</button>
            <button type="button" :class="NOTE_LINK" data-testid="template-note-linked" @click="form.note = 'linked'">Link one of my notes</button>
          </div>
        </template>
      </EventFields>
    </template>
  </SupaSplitSidebar>
</template>
