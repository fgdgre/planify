<script setup lang="ts">
import { EventNoteTile, RepeatField } from '@entities/calendar'
import type { Note } from '@shared/types/note'
import { PRIORITY_ITEMS, priorityLabel, type EventPriority } from '@shared/lib/priority'
import { ruleOf, weekdayOf } from '@shared/lib/recurrence'
import { latestRepeatUntil, toDateField } from '../helpers/template'
import { dayLabel, whenLabel, withDay, withEndTime } from '../helpers/event-time'
import type { EventSidebarFormData } from '../composables/event-sidebar'
import EventFormRow from './EventFormRow.vue'

const FIELD = 'border-0 px-0 bg-transparent focus-visible:ring-0'

const CHIP = 'min-h-9 cursor-pointer appearance-none rounded-md bg-foreground/5 px-2.5 text-sm outline-none hover:bg-foreground/10 focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:min-h-11 max-tablet:text-base max-tablet:[&::-webkit-calendar-picker-indicator]:hidden'

const props = defineProps<{
  errors: Record<string, string>
  isNew: boolean
  isOneDate: boolean
  notes: Note[]
  canAddNote: boolean
  defaultPriority: EventPriority
}>()

const emit = defineEmits<{ submit: []; openNote: [note: Note]; addNote: []; setRepeat: [rule: string | null] }>()

const form = defineModel<EventSidebarFormData>({ required: true })

const isTimeOpen = ref(false)
const opened = reactive({ location: false, description: false })
const fields = useTemplateRef('fields')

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

const showsTime = computed(() => isTimeOpen.value || Boolean(props.errors.date || props.errors.time))
const shows = (name: 'location' | 'description') => opened[name] || Boolean(form.value[name])

const open = async (name: 'location' | 'description') => {
  opened[name] = true
  await nextTick()
  fields.value?.querySelector<HTMLElement>(`[data-field="${name}"] :is(input, textarea)`)?.focus()
}

const close = (name: 'location' | 'description') => {
  opened[name] = false
  form.value[name] = ''
}

const startRepeating = () => emit('setRepeat', ruleOf({ frequency: 'WEEKLY', interval: 1, days: [weekdayOf(form.value.date.start ?? new Date())] }))

const setPriority = (value: unknown) => {
  form.value.priority = value === 'default' ? '' : (value as EventPriority)
}

const additions = computed(() => [
  !shows('location') && { name: 'location', label: 'Place', icon: 'lucide:map-pin', run: () => open('location') },
  !shows('description') && { name: 'description', label: 'Description', icon: 'lucide:text', run: () => open('description') },
  props.isNew && !form.value.repeat && { name: 'repeat', label: 'Repeat', icon: 'lucide:repeat', run: startRepeating },
  !form.value.priority && { name: 'priority', label: 'Priority', icon: 'lucide:flag', run: () => setPriority('high') },
  props.canAddNote && { name: 'note', label: 'Note', icon: 'lucide:notebook-pen', run: () => emit('addNote') },
].filter((addition) => addition !== false))
</script>

<template>
  <form class="flex min-w-0 flex-col" data-testid="event-form" @submit.prevent="emit('submit')">
    <SupaPageTitle v-model="form.title" label="Event title" placeholder="Event title" :error-message="errors.title" auto-focus class="mb-4" @next="emit('submit')" />

    <div ref="fields">
      <EventFormRow icon="lucide:clock" top>
        <button
          type="button"
          class="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 text-left text-sm font-medium pointer-coarse:min-h-11"
          :aria-expanded="showsTime"
          data-testid="event-form-when"
          @click="isTimeOpen = !isTimeOpen"
        >
          {{ whenLabel(form) }}
          <SupaIcon name="heroicons:chevron-down" :ui="{ icon: ['size-3.5 shrink-0 text-black/50 transition-transform', showsTime && 'rotate-180'].filter(Boolean).join(' ') }" />
        </button>

        <div v-if="showsTime" class="space-y-2 pt-1 pb-2" data-testid="event-form-time">
          <div class="flex flex-wrap items-center gap-x-1.5 gap-y-2">
            <button type="button" :class="[CHIP, openDay === 'start' && 'bg-primary-soft']" :aria-expanded="openDay === 'start'" data-testid="event-date-start" @click="toggleDay('start')">
              {{ form.date.start ? dayLabel(form.date.start) : 'Choose a date' }}
            </button>
            <template v-if="!form.all_day">
              <input v-model="form.startTime" type="time" aria-label="Start time" :class="CHIP" />
              <span aria-hidden="true">–</span>
              <input :value="form.endTime" type="time" aria-label="End time" :class="CHIP" @input="setEndTime(($event.target as HTMLInputElement).value)" />
            </template>
            <template v-if="endsLater || form.all_day">
              <span v-if="form.all_day" aria-hidden="true">–</span>
              <button type="button" :class="[CHIP, openDay === 'end' && 'bg-primary-soft']" :aria-expanded="openDay === 'end'" data-testid="event-date-end" @click="toggleDay('end')">
                {{ form.date.end ? dayLabel(form.date.end) : 'Choose a date' }}
              </button>
            </template>
          </div>

          <SupaCalendar v-if="openDay" :key="openDay" :model-value="form.date[openDay] ?? new Date()" @update:model-value="setDay" />

          <SupaSwitch v-model="form.all_day" label="All day" />

          <p v-if="errors.date || errors.time" class="text-sm text-error" role="alert" data-testid="event-time-error">{{ errors.date || errors.time }}</p>
        </div>

        <p v-if="isOneDate" class="pb-1.5 text-sm text-black/60" data-testid="event-one-date">You are changing this date only.</p>
      </EventFormRow>

      <EventFormRow v-if="form.repeat" icon="lucide:repeat" removes="repeating" top @remove="emit('setRepeat', null)">
        <RepeatField bare :model-value="form.repeat" :start="form.date.start" @update:model-value="(rule) => emit('setRepeat', rule)" />
        <div class="flex items-center justify-between gap-3 py-2">
          <label for="event-repeat-until" class="text-sm">Last day</label>
          <input
            id="event-repeat-until"
            v-model="form.repeatUntil"
            type="date"
            required
            :min="form.date.start && toDateField(form.date.start)"
            :max="form.date.start && latestRepeatUntil(form.date.start, form.repeat)"
            class="block min-h-9 min-w-0 appearance-none rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            data-testid="event-repeat-until"
          />
        </div>
        <p v-if="errors.repeat" class="pb-1.5 text-sm text-error" role="alert" data-testid="event-repeat-error">{{ errors.repeat }}</p>
      </EventFormRow>

      <EventFormRow v-if="shows('location')" icon="lucide:map-pin" removes="the place" data-field="location" @remove="close('location')">
        <SupaInput v-model="form.location" aria-label="Place" placeholder="Add a place or a link" no-shadow :ui="{ input: FIELD }" />
      </EventFormRow>

      <EventFormRow v-if="form.priority" icon="lucide:flag" removes="the priority" @remove="setPriority('default')">
        <SupaDropdown
          :model-value="form.priority"
          :items="[...PRIORITY_ITEMS, { value: 'default', label: `Default (${priorityLabel(defaultPriority).toLowerCase()})`, icon: 'lucide:settings' }]"
          menu-align="start"
          no-shadow
          :ui="{ trigger: 'border-0 px-0 bg-transparent pointer-coarse:min-h-11', menuContent: 'z-1000' }"
          test-id="event-form-priority"
          @update:model-value="setPriority"
        >
          <template #menuTrigger>
            <span class="text-sm">{{ priorityLabel(form.priority) }}</span>
            <SupaIcon name="heroicons:chevron-down" :ui="{ icon: 'size-3.5 shrink-0 text-black/50' }" />
          </template>
        </SupaDropdown>
      </EventFormRow>

      <EventFormRow v-if="shows('description')" icon="lucide:text" removes="the description" top data-field="description" @remove="close('description')">
        <SupaTextarea v-model="form.description" aria-label="Description" placeholder="Add a description" no-shadow :ui="{ textarea: `${FIELD} min-h-20 py-2 [field-sizing:content] h-auto max-h-72` }" />
      </EventFormRow>
    </div>

    <div v-if="notes.length" class="space-y-2 border-t border-black/8 pt-3 pb-1">
      <EventNoteTile v-for="note in notes" :key="note.id" :note="note" @open="emit('openNote', note)" />
    </div>

    <div v-if="additions.length" class="flex flex-wrap gap-2 border-t border-black/8 pt-4" data-testid="event-form-add">
      <button
        v-for="addition in additions"
        :key="addition.name"
        type="button"
        class="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 text-[13px] text-black/70 transition-colors hover:border-primary hover:text-foreground pointer-coarse:min-h-11"
        :data-testid="`event-add-${addition.name}`"
        @click="addition.run"
      >
        <SupaIcon :name="addition.icon" :ui="{ icon: 'size-3.5 shrink-0' }" />
        {{ addition.label }}
      </button>
    </div>
  </form>
</template>
