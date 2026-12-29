<script setup lang="ts">
import { EventNoteTile, RepeatField, type CalendarEventDisplay } from '@entities/calendar'
import type { EventTemplate } from '@features/event-templates'
import type { Note } from '@shared/types/note'
import { PRIORITY_ITEMS, priorityLabel, type EventPriority } from '@shared/lib/priority'
import { describeRecurrence } from '@shared/lib/recurrence'
import { latestRepeatUntil, toDateField } from '../helpers/template'
import { whenLabel, withEndTime } from '../helpers/event-time'
import type { EventSidebarFormData } from '../composables/event-sidebar'
import EventFormOverlap from './EventFormOverlap.vue'
import EventFormRow from './EventFormRow.vue'

type Section = 'template' | 'when' | 'repeat' | 'priority'

const FIELD = 'border-0 px-0 bg-transparent focus-visible:ring-0'
const LINK = 'px-0 text-primary-deep hover:underline pointer-coarse:min-h-11'
const POPUP = { modal: 'z-1000' }

const props = defineProps<{
  errors: Record<string, string>
  isNew: boolean
  isOneDate: boolean
  event?: CalendarEventDisplay | null
  notes: Note[]
  hasOpenNote: boolean
  defaultPriority: EventPriority
  templates: EventTemplate[]
  templateId: string
}>()

const emit = defineEmits<{ submit: []; openNote: [note: Note]; addNote: []; showNote: []; closeNote: []; setRepeat: [rule: string | null]; pickTemplate: [id: string]; newTemplate: []; manageTemplates: [] }>()

const form = defineModel<EventSidebarFormData>({ required: true })

const openSection = ref<Section | null>(null)
const isOpen = (section: Section) =>
  openSection.value === section
  || (section === 'when' && Boolean(props.errors.date || props.errors.time))
  || (section === 'repeat' && Boolean(props.errors.repeat))

const toggle = (section: Section) => {
  openSection.value = openSection.value === section ? null : section
}

const templateItems = computed(() => props.templates.map(({ id, name }) => ({ value: id, label: name })))
const templateName = computed(() => props.templates.find(({ id }) => id === props.templateId)?.name)

const pickTemplate = (id: string) => {
  openSection.value = null
  emit('pickTemplate', id)
}

const setDays = (date: EventSidebarFormData['date']) => {
  const { all_day: allDay, startTime, endTime } = form.value
  const isOneDay = date.start?.toDateString() === date.end?.toDateString()
  form.value.date = isOneDay && !allDay ? withEndTime(date, startTime, endTime) : date
}

const dayOf = (field: string | undefined) => (field ? new Date(`${field}T00:00`) : undefined)
const latestRepeatDay = computed(() => (form.value.date.start && form.value.repeat ? dayOf(latestRepeatUntil(form.value.date.start, form.value.repeat)) : undefined))

const setLastDay = (day: Date | undefined) => {
  if (day) form.value.repeatUntil = toDateField(day)
}

const setEndTime = (time: string) => {
  form.value.endTime = time
  form.value.date = withEndTime(form.value.date, form.value.startTime, time)
}

const repeatSummary = computed(() => {
  const { repeat, repeatUntil } = form.value
  if (!repeat) return 'Does not repeat'

  const until = dayOf(repeatUntil)
  const rule = describeRecurrence(repeat).replace('Repeats ', '')
  return `${rule.charAt(0).toUpperCase()}${rule.slice(1)}${until ? `, until ${until.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`
})

const PRIORITIES = [...PRIORITY_ITEMS, { value: 'default' as const, label: 'Default' }]

const setPriority = (value: string) => {
  form.value.priority = value === 'default' ? '' : (value as EventPriority)
}
</script>

<template>
  <form class="flex min-w-0 flex-col" data-testid="event-form" @submit.prevent="emit('submit')">
    <EventFormRow
      v-if="isNew"
      icon="lucide:layout-template"
      :summary="templateName ?? 'Start from a template'"
      :is-empty="!templateName"
      :is-open="isOpen('template')"
      test-id="event-template"
      class="mb-3 border-t-0! border-b pt-0!"
      @toggle="toggle('template')"
    >
      <SupaChoices v-if="templates.length" :model-value="templateId" :options="templateItems" :columns="2" label="Templates" test-id-prefix="template" class="max-h-60 overflow-y-auto" @update:model-value="pickTemplate" />
      <p v-else class="text-sm text-black/60" data-testid="templates-none">A template fills in the form for events you create again and again.</p>
      <div class="mt-2.5 flex flex-wrap gap-x-4">
        <SupaButton variant="transparent" size="sm" test-id="template-new" :ui="{ button: LINK }" @click="emit('newTemplate')">New template</SupaButton>
        <SupaButton v-if="templates.length" variant="transparent" size="sm" test-id="template-manage" :ui="{ button: LINK }" @click="emit('manageTemplates')">Manage templates</SupaButton>
      </div>
    </EventFormRow>

    <SupaPageTitle v-model="form.title" label="Event title" placeholder="Event title" :error-message="errors.title" auto-focus class="mb-3" @next="emit('submit')" />

    <EventFormRow icon="lucide:clock" :summary="whenLabel(form)" :is-open="isOpen('when')" test-id="event-form-when" @toggle="toggle('when')">
      <div class="space-y-3" data-testid="event-form-time">
        <SupaDatePickerRange :model-value="form.date" :error-message="errors.date" test-id="event-date" :ui="POPUP" @update:model-value="setDays" />
        <div v-if="!form.all_day" class="flex items-center gap-2">
          <SupaInput v-model="form.startTime" type="time" aria-label="Start time" />
          <span aria-hidden="true">–</span>
          <SupaInput :model-value="form.endTime" type="time" aria-label="End time" @update:model-value="setEndTime" />
        </div>

        <SupaSwitch v-model="form.all_day" label="All day" />

        <p v-if="errors.time" class="text-sm text-error" role="alert" data-testid="event-time-error">{{ errors.time }}</p>
      </div>
    </EventFormRow>
    <EventFormOverlap :form="form" :event="event" />
    <p v-if="isOneDate" class="pb-2 pl-[30px] text-sm text-black/60" data-testid="event-one-date">You are changing this date only.</p>

    <EventFormRow v-if="isNew" icon="lucide:repeat" :summary="repeatSummary" :is-empty="!form.repeat" :is-open="isOpen('repeat')" test-id="event-form-repeat" @toggle="toggle('repeat')">
      <div class="space-y-3">
        <RepeatField :model-value="form.repeat" :start="form.date.start" @update:model-value="(rule) => emit('setRepeat', rule)" />
        <SupaDatePicker
          v-if="form.repeat"
          :model-value="dayOf(form.repeatUntil)"
          label="Last day"
          :min="form.date.start"
          :max="latestRepeatDay"
          test-id="event-repeat-until"
          :ui="{ ...POPUP, label: 'text-[13px] font-normal text-black/60' }"
          @update:model-value="setLastDay"
        />
        <p v-if="errors.repeat" class="text-sm text-error" role="alert" data-testid="event-repeat-error">{{ errors.repeat }}</p>
      </div>
    </EventFormRow>

    <EventFormRow icon="lucide:map-pin">
      <SupaInput v-model="form.location" aria-label="Place" placeholder="Add a place or a link" no-shadow :ui="{ input: `${FIELD} h-9 pointer-coarse:h-11` }" />
    </EventFormRow>

    <EventFormRow icon="lucide:text">
      <SupaTextarea v-model="form.description" aria-label="Description" placeholder="Add a description" rows="1" no-shadow :ui="{ textarea: `${FIELD} h-auto min-h-9 max-h-72 resize-none py-2 [field-sizing:content] pointer-coarse:min-h-11` }" />
    </EventFormRow>

    <EventFormRow
      icon="lucide:flag"
      :summary="form.priority ? priorityLabel(form.priority) : `Default priority (${defaultPriority})`"
      :is-empty="!form.priority"
      :is-open="isOpen('priority')"
      test-id="event-form-priority"
      @toggle="toggle('priority')"
    >
      <SupaChoices :model-value="form.priority || 'default'" :options="PRIORITIES" :columns="2" label="Priority" test-id-prefix="priority" @update:model-value="setPriority" />
    </EventFormRow>

    <EventFormRow icon="lucide:notebook-pen">
      <div v-if="hasOpenNote" class="flex items-center gap-2">
        <button type="button" class="min-h-9 min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline max-tablet:text-base pointer-coarse:min-h-11" data-testid="event-form-note" @click="emit('showNote')">
          {{ form.noteTitle.trim() || 'Untitled note' }}
        </button>
        <SupaButton variant="transparent" size="sm" icon="lucide:x" aria-label="Remove the note" :ui="{ button: '-mr-2 w-8 shrink-0 text-black/50 hover:bg-foreground/5 hover:text-foreground pointer-coarse:-mr-3.5 pointer-coarse:size-11', icon: 'size-4' }" @click="emit('closeNote')" />
      </div>
      <button v-else type="button" class="min-h-9 w-full cursor-pointer text-left text-sm text-black/55 max-tablet:text-base hover:text-foreground pointer-coarse:min-h-11" data-testid="event-add-note" @click="emit('addNote')">
        {{ notes.length ? 'Add another note' : 'Add a note' }}
      </button>
      <div v-if="notes.length" class="space-y-2 pt-1 pb-2">
        <EventNoteTile v-for="note in notes" :key="note.id" :note="note" @open="emit('openNote', note)" />
      </div>
    </EventFormRow>
  </form>
</template>
