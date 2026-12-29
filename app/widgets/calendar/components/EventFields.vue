<script setup lang="ts">
import { RepeatField } from '@entities/calendar'
import { PRIORITY_ITEMS, priorityLabel, type EventPriority } from '@shared/lib/priority'
import { describeRecurrence } from '@shared/lib/recurrence'
import EventFormRow from './EventFormRow.vue'

interface Fields {
  title: string
  description: string
  location: string
  priority: EventPriority | ''
  repeat: string | null
}

const FIELD = 'border-0 px-0 bg-transparent focus-visible:ring-0'
const PRIORITIES = [...PRIORITY_ITEMS, { value: 'default' as const, label: 'Default' }]

const props = defineProps<{
  errors: Record<string, string>
  timeSummary: string
  defaultPriority: string
  canRepeat?: boolean
  repeatStart?: Date
  repeatUntil?: Date
  focusesTitle?: boolean
}>()

const emit = defineEmits<{ submit: []; setRepeat: [rule: string | null] }>()

const form = defineModel<Fields>({ required: true })

const openSection = ref('')
const isOpen = (section: string) =>
  openSection.value === section
  || (section === 'when' && Boolean(props.errors.date || props.errors.time))
  || (section === 'repeat' && Boolean(props.errors.repeat))

const toggle = (section: string) => {
  openSection.value = openSection.value === section ? '' : section
}

const repeatSummary = computed(() => {
  if (!form.value.repeat) return 'Does not repeat'

  const rule = describeRecurrence(form.value.repeat).replace('Repeats ', '')
  const until = props.repeatUntil?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return `${rule.charAt(0).toUpperCase()}${rule.slice(1)}${until ? `, until ${until}` : ''}`
})

const setPriority = (value: unknown) => {
  form.value.priority = value === 'default' ? '' : (value as EventPriority)
}
</script>

<template>
  <form class="flex min-w-0 flex-col" @submit.prevent="emit('submit')">
    <slot name="first" :is-open="isOpen('first')" :toggle="() => toggle('first')" />

    <SupaPageTitle v-model="form.title" label="Event title" placeholder="Event title" :error-message="errors.title" :auto-focus="focusesTitle" class="mb-3" @next="emit('submit')" />

    <EventFormRow icon="lucide:clock" :summary="timeSummary" :is-open="isOpen('when')" test-id="event-form-when" @toggle="toggle('when')">
      <div class="space-y-3" data-testid="event-form-time">
        <slot name="time" />
      </div>
    </EventFormRow>
    <slot name="after-time" />

    <EventFormRow v-if="canRepeat" icon="lucide:repeat" :summary="repeatSummary" :is-empty="!form.repeat" :is-open="isOpen('repeat')" test-id="event-form-repeat" @toggle="toggle('repeat')">
      <div class="space-y-3">
        <RepeatField :model-value="form.repeat" :start="repeatStart" @update:model-value="(rule) => emit('setRepeat', rule)" />
        <slot name="repeat" />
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
      <slot name="note" />
    </EventFormRow>
  </form>
</template>
