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

const props = defineProps<{ start?: Date }>()

const rule = defineModel<string | null>({ required: true })

const repeat = computed(() => repeatOf(rule.value))
const chosen = computed(() => (repeat.value ? `${repeat.value.frequency}-${repeat.value.interval}` : 'none'))
const firstDay = computed(() => weekdayOf(props.start ?? new Date()))
const days = computed<Weekday[]>(() => (repeat.value?.days.length ? repeat.value.days : [firstDay.value]))

const choose = (value: string) => {
  const [name, interval] = value.split('-')
  const frequency = REPEAT_FREQUENCIES.find((known) => known === name)
  rule.value = frequency ? ruleOf({ frequency, interval: Number(interval), days: days.value }) : null
}

const toggle = (day: Weekday) => {
  if (!repeat.value) return
  const next = days.value.includes(day) ? days.value.filter((other) => other !== day) : [...days.value, day]
  if (next.length) rule.value = ruleOf({ ...repeat.value, days: next })
}
</script>

<template>
  <div class="w-full space-y-3" data-testid="repeat-field">
    <SupaChoices :model-value="chosen" :options="CHOICES" :columns="2" label="Repeat" test-id-prefix="repeat" @update:model-value="choose" />

    <div v-if="repeat?.frequency === 'WEEKLY'">
      <p class="mb-1.5 text-[13px] text-black/60">On these days</p>
      <div class="grid w-full grid-cols-7 gap-1" role="group" aria-label="Days of the week">
        <button
          v-for="day in WEEKDAYS"
          :key="day"
          type="button"
          class="h-9 min-w-0 cursor-pointer rounded-md border text-xs font-medium transition-colors pointer-coarse:h-11"
          :class="days.includes(day) ? 'border-primary bg-primary text-[#18181b]' : 'border-border bg-background text-black/60 hover:border-primary'"
          :aria-pressed="days.includes(day)"
          :data-testid="`repeat-day-${day}`"
          @click="toggle(day)"
        >
          {{ WEEKDAY_LABELS[day] }}
        </button>
      </div>
    </div>
  </div>
</template>
