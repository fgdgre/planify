<script setup lang="ts">
import { startOf } from '@entities/calendar'
import { timeOf } from '@shared/lib/clock'
import type { NoteCard } from '@shared/types/note'

const props = defineProps<{
  item: NoteCard
  color?: string
  isOpen?: boolean
}>()

defineEmits<{ view: [] }>()

const dayOf = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })

const where = computed(() => {
  const { event_start_at: start, event_title: title, event_all_day: allDay, updated_at: updated } = props.item
  if (!start) return { event: null, when: dayOf(new Date(updated)) }

  const at = startOf({ start_at: start, all_day: Boolean(allDay) })
  return { event: title?.trim() || '(No title)', when: allDay ? dayOf(at) : `${dayOf(at)}, ${timeOf(at)}` }
})

const text = computed(() => props.item.content_text?.replace(/\s+/g, ' ').trim() ?? '')
</script>

<template>
  <button
    type="button"
    class="block w-full cursor-pointer rounded-lg px-3 py-2.5 text-left transition-colors"
    :class="isOpen ? 'bg-primary-soft' : 'hover:bg-foreground/[0.04]'"
    :aria-current="isOpen || undefined"
    data-testid="note-card"
    @click="$emit('view')"
  >
    <span class="flex items-baseline justify-between gap-3">
      <span class="min-w-0 truncate text-[15px] font-medium">{{ item.title }}</span>
      <span class="shrink-0 text-xs text-black/60">{{ where.when }}</span>
    </span>
    <span class="mt-0.5 block truncate text-sm text-black/60">{{ text || 'No text yet' }}</span>
    <span v-if="where.event" class="mt-1 flex items-center gap-1.5 text-[13px] text-black/60">
      <span class="size-2 shrink-0 rounded-full" :style="{ backgroundColor: color }" />
      <span class="min-w-0 truncate">{{ where.event }}</span>
      <span v-if="item.event_count > 1" class="shrink-0" data-testid="note-event-count">+{{ item.event_count - 1 }}</span>
    </span>
  </button>
</template>
