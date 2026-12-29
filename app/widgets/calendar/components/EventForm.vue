<script setup lang="ts">
import { EventNoteTile, RepeatField } from '@entities/calendar'
import type { EventTemplate } from '@features/event-templates'
import type { Note } from '@shared/types/note'
import { PRIORITY_ITEMS, priorityLabel, type EventPriority } from '@shared/lib/priority'
import { describeRecurrence } from '@shared/lib/recurrence'
import { latestRepeatUntil, toDateField } from '../helpers/template'
import { dayLabel, whenLabel, withDay, withEndTime } from '../helpers/event-time'
import type { EventSidebarFormData } from '../composables/event-sidebar'
import EventFormRow from './EventFormRow.vue'

type Section = 'template' | 'when' | 'repeat' | 'priority'

const FIELD = 'border-0 px-0 bg-transparent focus-visible:ring-0'
const CHIP = 'min-h-9 cursor-pointer appearance-none rounded-md border border-border bg-background px-2.5 text-sm outline-none hover:border-primary focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:min-h-11 max-tablet:text-base max-tablet:[&::-webkit-calendar-picker-indicator]:hidden'

const props = defineProps<{
  errors: Record<string, string>
  isNew: boolean
  isOneDate: boolean
  notes: Note[]
  hasOpenNote: boolean
  defaultPriority: EventPriority
  templates: EventTemplate[]
  templateId: string
}>()

const emit = defineEmits<{ submit: []; openNote: [note: Note]; addNote: []; showNote: []; closeNote: []; setRepeat: [rule: string | null]; pickTemplate: [id: string] }>()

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

const openDay = ref<'start' | 'end' | null>(null)
const endsLater = computed(() => form.value.date.start?.toDateString() !== form.value.date.end?.toDateString())

const toggleDay = (edge: 'start' | 'end') => {
  openDay.value = openDay.value === edge ? null : edge
}

const setDay = (day: Date | undefined) => {
  if (day && openDay.value) form.value.date = withDay(form.value.date, openDay.value, day)
  openDay.value = null
}

const setEndTime = (time: string) => {
  form.value.endTime = time
  form.value.date = withEndTime(form.value.date, form.value.startTime, time)
}

const repeatSummary = computed(() => {
  const { repeat, repeatUntil } = form.value
  if (!repeat) return 'Does not repeat'

  const until = repeatUntil ? new Date(`${repeatUntil}T00:00`) : null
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
      v-if="isNew && templates.length"
      icon="lucide:layout-template"
      :summary="templateName ?? 'Start from a template'"
      :is-empty="!templateName"
      :is-open="isOpen('template')"
      test-id="event-template"
      class="mb-3 border-t-0! border-b pt-0!"
      @toggle="toggle('template')"
    >
      <SupaChoices :model-value="templateId" :options="templateItems" :columns="2" label="Templates" test-id-prefix="template" class="max-h-60 overflow-y-auto" @update:model-value="pickTemplate" />
    </EventFormRow>

    <SupaPageTitle v-model="form.title" label="Event title" placeholder="Event title" :error-message="errors.title" auto-focus class="mb-3" @next="emit('submit')" />

    <EventFormRow icon="lucide:clock" :summary="whenLabel(form)" :is-open="isOpen('when')" test-id="event-form-when" @toggle="toggle('when')">
      <div class="space-y-3" data-testid="event-form-time">
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" :class="[CHIP, openDay === 'start' && 'border-primary']" :aria-expanded="openDay === 'start'" data-testid="event-date-start" @click="toggleDay('start')">
            {{ form.date.start ? dayLabel(form.date.start) : 'Choose a date' }}
          </button>
          <template v-if="!form.all_day">
            <input v-model="form.startTime" type="time" aria-label="Start time" :class="CHIP" />
            <span aria-hidden="true">–</span>
            <input :value="form.endTime" type="time" aria-label="End time" :class="CHIP" @input="setEndTime(($event.target as HTMLInputElement).value)" />
          </template>
          <template v-if="endsLater || form.all_day">
            <span v-if="form.all_day" aria-hidden="true">–</span>
            <button type="button" :class="[CHIP, openDay === 'end' && 'border-primary']" :aria-expanded="openDay === 'end'" data-testid="event-date-end" @click="toggleDay('end')">
              {{ form.date.end ? dayLabel(form.date.end) : 'Choose a date' }}
            </button>
          </template>
        </div>

        <SupaCalendar v-if="openDay" :key="openDay" :model-value="form.date[openDay] ?? new Date()" @update:model-value="setDay" />

        <SupaSwitch v-model="form.all_day" label="All day" />

        <p v-if="errors.date || errors.time" class="text-sm text-error" role="alert" data-testid="event-time-error">{{ errors.date || errors.time }}</p>
      </div>
    </EventFormRow>
    <p v-if="isOneDate" class="pb-2 pl-[30px] text-sm text-black/60" data-testid="event-one-date">You are changing this date only.</p>

    <EventFormRow v-if="isNew" icon="lucide:repeat" :summary="repeatSummary" :is-empty="!form.repeat" :is-open="isOpen('repeat')" test-id="event-form-repeat" @toggle="toggle('repeat')">
      <div class="space-y-3">
        <RepeatField :model-value="form.repeat" :start="form.date.start" @update:model-value="(rule) => emit('setRepeat', rule)" />
        <div v-if="form.repeat">
          <label for="event-repeat-until" class="mb-1.5 block text-[13px] text-black/60">Last day</label>
          <input
            id="event-repeat-until"
            v-model="form.repeatUntil"
            type="date"
            required
            :min="form.date.start && toDateField(form.date.start)"
            :max="form.date.start && latestRepeatUntil(form.date.start, form.repeat)"
            class="block min-h-9 w-full min-w-0 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring max-tablet:text-base pointer-coarse:min-h-11"
            data-testid="event-repeat-until"
          />
        </div>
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
        <button type="button" class="-mr-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-black/50 hover:bg-foreground/5 hover:text-foreground pointer-coarse:-mr-3.5 pointer-coarse:size-11" aria-label="Remove the note" @click="emit('closeNote')">
          <SupaIcon name="lucide:x" :ui="{ icon: 'size-4' }" />
        </button>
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
