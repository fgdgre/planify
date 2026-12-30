<script setup lang="ts">
import { EventNoteTile, type CalendarEventDisplay } from '@entities/calendar'
import type { EventTemplate } from '@features/event-templates'
import type { Note } from '@shared/types/note'
import type { EventPriority } from '@shared/lib/priority'
import { latestRepeatUntil, toDateField } from '../helpers/template'
import { whenLabel, withEndTime } from '../helpers/event-time'
import type { EventSidebarFormData } from '../composables/event-sidebar'
import EventFields from './EventFields.vue'
import EventFormNote from './EventFormNote.vue'
import EventFormOverlap from './EventFormOverlap.vue'
import EventFormRow from './EventFormRow.vue'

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

const emit = defineEmits<{ submit: []; openNote: [note: Note]; addNote: []; showNote: []; closeNote: []; setRepeat: [rule: string | null]; pickTemplate: [id: string]; newTemplate: []; manageTemplates: []; move: [period: { start: Date; end: Date }] }>()

const form = defineModel<EventSidebarFormData>({ required: true })

const templateItems = computed(() => props.templates.map(({ id, name }) => ({ value: id, label: name })))
const templateName = computed(() => props.templates.find(({ id }) => id === props.templateId)?.name)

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
</script>

<template>
  <EventFields
    v-model="form"
    :errors="errors"
    :time-summary="whenLabel(form)"
    :default-priority="defaultPriority"
    :can-repeat="isNew"
    :repeat-start="form.date.start"
    :repeat-until="dayOf(form.repeatUntil)"
    focuses-title
    data-testid="event-form"
    @submit="emit('submit')"
    @set-repeat="(rule) => emit('setRepeat', rule)"
  >
    <template v-if="isNew" #first="{ isOpen, toggle }">
      <EventFormRow
        icon="lucide:layout-template"
        :summary="templateName ?? 'Start from a template'"
        :is-empty="!templateName"
        :is-open="isOpen"
        test-id="event-template"
        class="mb-3 border-t-0! border-b pt-0!"
        @toggle="toggle"
      >
        <SupaChoices
          v-if="templates.length"
          :model-value="templateId"
          :options="templateItems"
          :columns="2"
          label="Templates"
          test-id-prefix="template"
          class="max-h-60 overflow-y-auto"
          @update:model-value="(id: unknown) => { toggle(); emit('pickTemplate', String(id)) }"
        />
        <p v-else class="text-sm text-black/60" data-testid="templates-none">A template fills in the form for events you create again and again.</p>
        <div class="mt-2.5 flex flex-wrap gap-x-4">
          <SupaButton variant="transparent" size="sm" test-id="template-new" :ui="{ button: LINK }" @click="emit('newTemplate')">New template</SupaButton>
          <SupaButton v-if="templates.length" variant="transparent" size="sm" test-id="template-manage" :ui="{ button: LINK }" @click="emit('manageTemplates')">Manage templates</SupaButton>
        </div>
      </EventFormRow>
    </template>

    <template #time>
      <SupaDatePickerRange :model-value="form.date" :error-message="errors.date" test-id="event-date" :ui="POPUP" @update:model-value="setDays" />
      <div v-if="!form.all_day" class="flex items-center gap-2">
        <SupaInput v-model="form.startTime" type="time" aria-label="Start time" />
        <span aria-hidden="true">–</span>
        <SupaInput :model-value="form.endTime" type="time" aria-label="End time" @update:model-value="setEndTime" />
      </div>
      <SupaSwitch v-model="form.all_day" label="All day" />
      <p v-if="errors.time" class="text-sm text-error" role="alert" data-testid="event-time-error">{{ errors.time }}</p>
    </template>

    <template #after-time>
      <EventFormOverlap :form="form" :event="event" @move="(period) => emit('move', period)" />
      <p v-if="isOneDate" class="pb-2 pl-[30px] text-sm text-black/60" data-testid="event-one-date">You are changing this date only.</p>
    </template>

    <template #repeat>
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
    </template>

    <template #note>
      <EventFormNote v-if="hasOpenNote" :title="form.noteTitle.trim() || 'Untitled note'" @show="emit('showNote')" @remove="emit('closeNote')" />
      <button v-else type="button" class="min-h-9 w-full cursor-pointer text-left text-sm text-black/60 max-tablet:text-base hover:text-foreground pointer-coarse:min-h-11" data-testid="event-add-note" @click="emit('addNote')">
        {{ notes.length ? 'Add another note' : 'Add a note' }}
      </button>
      <div v-if="notes.length" class="space-y-2 pt-1 pb-2">
        <EventNoteTile v-for="note in notes" :key="note.id" :note="note" @open="emit('openNote', note)" />
      </div>
    </template>
  </EventFields>
</template>
