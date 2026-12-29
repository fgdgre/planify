<script setup lang="ts">
import { REPEAT_FREQUENCIES, repeatOf, ruleOf, WEEKDAY_LABELS, WEEKDAYS, weekdayOf, type Weekday } from '@shared/lib/recurrence'

const CHOICES = [
  { value: 'none', label: 'Never' },
  { value: 'DAILY-1', label: 'Every day' },
  { value: 'WEEKLY-1', label: 'Every week' },
  { value: 'WEEKLY-2', label: 'Every 2 weeks' },
  { value: 'MONTHLY-1', label: 'Every month' },
  { value: 'YEARLY-1', label: 'Every year' },
]

const DAYS = WEEKDAYS.map((day) => ({ value: day, label: WEEKDAY_LABELS[day] }))

const props = defineProps<{ start?: Date }>()

const rule = defineModel<string | null>({ required: true })

const repeat = computed(() => repeatOf(rule.value))
const chosen = computed(() => (repeat.value ? `${repeat.value.frequency}-${repeat.value.interval}` : 'none'))
const firstDay = computed(() => weekdayOf(props.start ?? new Date()))
const days = computed<Weekday[]>(() => (repeat.value?.days.length ? repeat.value.days : [firstDay.value]))

const choose = (value: string | string[]) => {
  if (Array.isArray(value)) return
  const [name, interval] = value.split('-')
  const frequency = REPEAT_FREQUENCIES.find((known) => known === name)
  rule.value = frequency ? ruleOf({ frequency, interval: Number(interval), days: days.value }) : null
}

const setDays = (next: Weekday | '' | Weekday[]) => {
  if (repeat.value && Array.isArray(next) && next.length) rule.value = ruleOf({ ...repeat.value, days: next })
}
</script>

<template>
  <div class="w-full space-y-3" data-testid="repeat-field">
    <SupaChoices :model-value="chosen" :options="CHOICES" :columns="2" label="Repeat" test-id-prefix="repeat" @update:model-value="choose" />

    <div v-if="repeat?.frequency === 'WEEKLY'">
      <p class="mb-1.5 text-[13px] text-black/60">On these days</p>
      <SupaChoices :model-value="days" :options="DAYS" :columns="7" label="Days of the week" test-id-prefix="repeat-day" @update:model-value="setDays" />
    </div>
  </div>
</template>
