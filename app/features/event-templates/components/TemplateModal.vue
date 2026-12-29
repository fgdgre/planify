<script setup lang="ts">
import { RepeatField } from '@entities/calendar'
import { trackClick } from '@shared/lib/analytics'
import { useDiscardQuestion } from '@shared/lib/unsaved'
import { PRIORITY_ITEMS } from '@shared/lib/priority'
import { useEventTemplates } from '../composables/event-templates'
import { emptyTemplate, lengthItems, templateErrors, type TemplateForm } from '../helpers/template-form'
import TemplateNotePicker from './TemplateNotePicker.vue'

const NOTES = [
  { value: 'none' as const, label: 'No note' },
  { value: 'new' as const, label: 'New note' },
  { value: 'linked' as const, label: 'My note' },
]

const props = defineProps<{ template?: TemplateForm | null }>()
const emit = defineEmits<{ close: [] }>()

const { save } = useEventTemplates()

const form = ref<TemplateForm>({ ...emptyTemplate(), ...props.template })
const tried = ref(false)
const saving = ref(false)
const errors = computed(() => (tried.value ? templateErrors(form.value) : {}))

const setAllDay = (allDay: boolean) => {
  form.value.allDay = allDay
  form.value.minutes = allDay ? 1440 : 60
}

const atStart = JSON.stringify(form.value)
const { ask } = useDiscardQuestion()

const requestClose = async () => {
  if (JSON.stringify(form.value) === atStart || (await ask())) emit('close')
}

const submit = async () => {
  tried.value = true
  if (Object.keys(errors.value).length || saving.value) return

  saving.value = true
  const saved = await save(form.value)
  saving.value = false
  if (saved) emit('close')
}
</script>

<template>
  <SupaModal
    :title="form.id ? 'Edit template' : 'New template'"
    role="dialog"
    aria-label="Template"
    scrollable-content
    data-testid="template-modal"
    :ui="{ wrapper: 'max-w-[520px] z-110 max-h-[calc(100%-2rem)]', backdrop: 'z-100' }"
    @close="requestClose"
  >
    <form class="flex flex-col gap-4 py-2 text-foreground" @submit.prevent="submit">
      <SupaInput v-model="form.name" label="Name of the template" placeholder="Client call" :maxlength="100" :error-message="errors.name" :highlight-error="!!errors.name" test-id="template-name" />
      <SupaInput v-model="form.title" label="Event title" placeholder="Call with a client" :error-message="errors.title" :highlight-error="!!errors.title" test-id="template-title" />
      <SupaTextarea v-model="form.description" label="Description" placeholder="Add a description..." resizable />
      <SupaInput v-model="form.location" label="Location" placeholder="Add a location..." />

      <SupaSwitch :model-value="form.allDay" label="All day" @update:model-value="(value) => setAllDay(Boolean(value))" />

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
        <div v-if="!form.allDay" class="min-w-0 space-y-1.5">
          <label for="template-start" class="text-sm font-medium text-foreground">Usual start, if any</label>
          <input
            id="template-start"
            v-model="form.startTime"
            type="time"
            class="block min-h-9 w-full min-w-0 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      <div>
        <p class="mb-2 text-sm font-medium">Repeat</p>
        <RepeatField v-model="form.rule" />
      </div>

      <SupaDropdown
        :model-value="form.priority || 'default'"
        label="Priority"
        :items="[...PRIORITY_ITEMS, { value: 'default', label: 'Default from Settings' }]"
        menu-align="start"
        :ui="{ trigger: 'w-full pointer-coarse:min-h-11', menuContent: 'z-1000' }"
        test-id="template-priority"
        @update:model-value="(value) => (form.priority = value === 'default' ? '' : (value as TemplateForm['priority']))"
      />

      <div class="space-y-3">
        <p class="text-sm font-medium">Note</p>
        <SupaSegmented v-model="form.note" :options="NOTES" test-id-prefix="template-note" class="w-max" />
        <template v-if="form.note === 'new'">
          <SupaInput v-model="form.noteTitle" label="Note title" placeholder="Empty: named after the event" test-id="template-note-title" />
          <p class="-mt-2 text-xs text-black/60">The date of the event is added, so notes are easy to tell apart.</p>
          <SupaRichTextarea v-model="form.noteContent" label="Note text" placeholder="What each note starts with..." :ui="{ editor: 'min-h-[140px]' }" />
        </template>
        <TemplateNotePicker v-else-if="form.note === 'linked'" v-model="form.noteId" :error="errors.note" />
      </div>
    </form>

    <template #actions>
      <SupaButton variant="transparent" test-id="template-cancel" @click="requestClose">Cancel</SupaButton>
      <SupaButton color="primary" :loading="saving" test-id="template-save" v-bind="trackClick('template_save')" @click="submit">Save template</SupaButton>
    </template>
  </SupaModal>
</template>
