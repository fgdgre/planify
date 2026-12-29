<script setup lang="ts">
import type { EventPriority } from '@shared/lib/priority'
import { useEventLinks } from '../composables/event-links'
import { conflictAdvice, matters } from '../helpers/conflicts'
import type { CalendarEventDisplay } from '../types'

const props = defineProps<{
  event: CalendarEventDisplay
  other: CalendarEventDisplay
  minutes: number
  priority: EventPriority
  otherPriority: EventPriority
  isKept: boolean
}>()

const emit = defineEmits<{ open: []; prefer: [side: 'this' | 'other']; keep: [keep: boolean] }>()

const { originalLinkOf } = useEventLinks()

const order = computed(() => matters(props.priority, props.otherPriority))
const chosen = computed(() => (order.value > 0 ? 'this' : order.value < 0 ? 'other' : ''))
const sides = computed(() => [{ value: 'this' as const, label: 'This event' }, { value: 'other' as const, label: props.other.title }])
const answerUrl = computed(() => originalLinkOf(order.value < 0 ? props.event : props.other))

const prefer = (side: unknown) => {
  if (side !== chosen.value && (side === 'this' || side === 'other')) emit('prefer', side)
}
</script>

<template>
  <div class="rounded-lg px-3.5 py-2.5 text-sm" :class="isKept ? 'bg-primary-soft' : 'bg-amber-50'" data-testid="event-overlap">
    <p :class="!isKept && 'text-warning-deep'">
      Overlaps
      <button type="button" class="cursor-pointer font-semibold wrap-anywhere underline-offset-2 hover:underline" data-testid="conflict-open" @click="emit('open')">{{ other.title }}</button>
      by {{ minutes }} min<template v-if="isKept">. You keep both.</template>
    </p>

    <SupaButton v-if="isKept" variant="transparent" size="sm" test-id="conflict-undo" :ui="{ button: 'px-0 text-primary-deep hover:underline' }" @click="emit('keep', false)">Undo</SupaButton>

    <template v-else>
      <p class="mt-1 wrap-anywhere text-black/70" data-testid="conflict-advice">{{ conflictAdvice({ priority, otherPriority, other }) }}</p>
      <p class="mt-2.5 mb-1.5 text-[13px] text-black/60">Which one matters more?</p>
      <SupaChoices :model-value="chosen" :options="sides" :columns="2" label="Which one matters more?" test-id-prefix="conflict" @update:model-value="prefer" />
      <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <a
          v-if="answerUrl"
          :href="answerUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex min-h-8 items-center font-medium text-primary-deep hover:underline pointer-coarse:min-h-11"
          data-testid="conflict-answer"
        >
          Answer in Google
        </a>
        <SupaButton variant="transparent" size="sm" test-id="conflict-keep" :ui="{ button: 'px-0 text-primary-deep hover:underline pointer-coarse:min-h-11' }" @click="emit('keep', true)">Keep both</SupaButton>
      </div>
    </template>
  </div>
</template>
