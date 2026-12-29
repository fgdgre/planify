<script setup lang="ts">
import { REPEAT_FREQUENCIES, repeatOf, ruleOf, WEEKDAY_LABELS, WEEKDAYS, weekdayOf, type Weekday } from '@shared/lib/recurrence'

const CHOICES = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'DAILY-1', label: 'Every day' },
  { value: 'WEEKLY-1', label: 'Every week' },
  { value: 'WEEKLY-2', label: 'Every 2 weeks' },
  { value: 'MONTHLY-1', label: 'Every month' },
  { value: 'YEARLY-1', label: 'Every year' },
]

const props = defineProps<{ start?: Date; bare?: boolean }>()

const rule = defineModel<string | null>({ required: true })

const repeat = computed(() => repeatOf(rule.value))
const chosen = computed(() => (repeat.value ? `${repeat.value.frequency}-${repeat.value.interval}` : 'none'))
const firstDay = computed(() => weekdayOf(props.start ?? new Date()))
const days = computed<Weekday[]>(() => (repeat.value?.days.length ? repeat.value.days : [firstDay.value]))

const choose = (value: unknown) => {
  const [name, interval] = String(value).split('-')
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
  <div class="space-y-2" data-testid="repeat-field">
    <SupaDropdown
      :model-value="chosen"
      :label="bare ? undefined : 'Repeat'"
      :no-shadow="bare"
      :items="CHOICES"
      menu-align="start"
      :ui="{ trigger: bare ? 'border-0 px-0 bg-transparent pointer-coarse:min-h-11' : 'w-full pointer-coarse:min-h-11', menuContent: 'z-1000' }"
      test-id="repeat-menu"
      @update:model-value="choose"
    />
    <div v-if="repeat?.frequency === 'WEEKLY'" class="grid grid-cols-7 gap-1" role="group" aria-label="Days of the week">
      <button
        v-for="day in WEEKDAYS"
        :key="day"
        type="button"
        class="h-9 cursor-pointer rounded-md border text-xs font-medium transition-colors pointer-coarse:h-11"
        :class="days.includes(day) ? 'border-primary bg-primary text-[#18181b]' : 'border-border text-black/60 hover:border-primary'"
        :aria-pressed="days.includes(day)"
        :data-testid="`repeat-day-${day}`"
        @click="toggle(day)"
      >
        {{ WEEKDAY_LABELS[day] }}
      </button>
    </div>
  </div>
</template>
