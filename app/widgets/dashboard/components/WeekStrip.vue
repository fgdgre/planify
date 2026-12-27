<script setup lang="ts">
import type { PlannedEvent, WeekDay } from '@entities/calendar'

const MOST_BARS = 6

defineProps<{ days: WeekDay[]; colorOf: (planned: PlannedEvent) => string }>()

const emit = defineEmits<{ open: [date: Date] }>()

const letter = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow' })
const full = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

const nameOf = ({ date, events }: WeekDay) => `${full.format(date)}, ${events.length} ${events.length === 1 ? 'event' : 'events'}`
</script>

<template>
  <section data-testid="home-week">
    <h2 class="text-sm font-medium text-black/60">This week</h2>
    <div class="mt-2 grid grid-cols-7 gap-1">
      <button
        v-for="day in days"
        :key="day.date.getTime()"
        type="button"
        class="flex cursor-pointer flex-col items-stretch gap-1.5 rounded-lg px-1 pt-2 pb-1.5 hover:bg-primary-soft"
        :aria-label="nameOf(day)"
        :aria-current="day.isToday ? 'date' : undefined"
        @click="emit('open', day.date)"
      >
        <span class="flex h-14 flex-col justify-end gap-0.5">
          <span
            v-for="planned in day.events.slice(0, MOST_BARS)"
            :key="planned.event.id"
            class="h-[7px] rounded-[3px]"
            :style="{ background: colorOf(planned) }"
          />
          <span v-if="!day.events.length" class="h-px bg-black/15" />
        </span>
        <span class="text-center text-xs leading-4" :class="day.isToday ? 'font-semibold text-primary-deep' : 'text-black/60'">
          {{ letter.format(day.date) }}<br>{{ day.date.getDate() }}
        </span>
      </button>
    </div>
  </section>
</template>
