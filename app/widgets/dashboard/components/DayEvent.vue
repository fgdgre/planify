<script setup lang="ts">
import { computed } from 'vue'
import { endOf, PriorityMark, startOf, timeOnDay, type PlannedEvent } from '@entities/calendar'
import type { EventPriority } from '@shared/lib/priority'
import type { Note } from '@shared/types/note'
import { timeOf } from '../helpers/labels'

const props = defineProps<{
  planned: PlannedEvent
  today: Date
  accounts: string
  color: string
  priority: EventPriority
  notes: Note[]
  joinLink: string | null
  answerLink: string | null
}>()

const emit = defineEmits<{ open: []; openNote: [note: Note]; addNote: [] }>()

const event = computed(() => props.planned.event)
const start = computed(() => {
  if (event.value.all_day) return 'All day'
  return startOf(event.value) < props.today ? 'Earlier' : timeOnDay(event.value, props.today)
})
const details = computed(() =>
  [event.value.all_day ? '' : `until ${timeOf(endOf(event.value))}`, props.accounts, event.value.location?.startsWith('http') ? '' : event.value.location?.trim()]
    .filter(Boolean)
    .join(', '),
)
const isMuted = computed(() => props.planned.isOver || props.planned.isDeclined)
const canAddNote = computed(() => !props.notes.length && !isMuted.value)
</script>

<template>
  <li
    class="grid grid-cols-[64px_4px_minmax(0,1fr)] gap-x-3 border-t border-black/8 py-3 @2xl:grid-cols-[64px_4px_minmax(0,1fr)_auto]"
    :data-needs-you="planned.overlaps || planned.needsAnswer ? '' : undefined"
    data-testid="home-event"
  >
    <span class="text-sm leading-6 font-medium" :class="isMuted ? 'text-black/55' : 'text-black'" data-testid="home-event-start">{{ start }}</span>
    <span class="rounded-full" :class="isMuted && 'opacity-40'" :style="{ background: color }" />

    <div class="flex min-w-0 flex-col items-start gap-0.5">
      <button type="button" class="flex max-w-full cursor-pointer items-baseline gap-2 text-left hover:underline" @click="emit('open')">
        <span class="min-w-0 text-[15px] leading-6 font-medium wrap-anywhere" :class="isMuted ? 'text-black/60' : 'text-black'">
          {{ event.title || '(No title)' }}
        </span>
        <PriorityMark v-if="!isMuted" :priority="priority" short class="self-center" />
        <span v-if="planned.isDeclined" class="shrink-0 text-sm text-black/60" data-testid="dashboard-event-declined">Declined</span>
        <span v-else-if="planned.needsAnswer" class="shrink-0 text-sm text-black/60">No answer yet</span>
      </button>
      <p class="text-sm leading-5 wrap-anywhere text-black/60">{{ details }}</p>
      <p v-if="planned.overlaps" class="flex items-start gap-1.5 text-sm leading-5 font-medium text-warning-deep" data-testid="home-overlap">
        <SupaIcon name="lucide:triangle-alert" :ui="{ icon: 'mt-0.5 size-4 shrink-0' }" />
        Overlaps {{ planned.overlaps.title }} by {{ planned.overlaps.minutes }} min
      </p>
      <button
        v-for="note in notes"
        :key="note.id"
        type="button"
        class="flex max-w-full cursor-pointer items-center gap-1.5 py-0.5 text-left text-sm text-primary-deep hover:underline"
        data-testid="home-event-note"
        @click="emit('openNote', note)"
      >
        <SupaIcon name="lucide:notebook-pen" :ui="{ icon: 'size-4 shrink-0' }" />
        <span class="truncate">{{ note.title }}</span>
      </button>
    </div>

    <div class="col-start-3 flex flex-wrap items-center gap-2 not-empty:mt-2 @2xl:col-start-4 @2xl:mt-0">
      <a
        v-if="answerLink"
        :href="answerLink"
        target="_blank"
        rel="noopener noreferrer"
        class="home-action"
      >
        Answer in Google
      </a>
      <a v-if="joinLink" :href="joinLink" target="_blank" rel="noopener noreferrer" class="home-action">Join</a>
      <button v-if="canAddNote" type="button" class="home-action" @click="emit('addNote')">Add note</button>
    </div>
  </li>
</template>

<style scoped>
.home-action {
  display: inline-flex;
  align-items: center;
  min-height: 34px;
  padding-inline: 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}

.home-action:hover {
  border-color: var(--primary-deep);
}

@media (pointer: coarse) {
  .home-action {
    min-height: 44px;
  }
}
</style>
