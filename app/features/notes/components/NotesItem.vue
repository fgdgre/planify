<script setup lang="ts">
import { startOf } from '@entities/calendar'
import { timeOf } from '@shared/lib/clock'
import type { NoteCard } from '@shared/types/note'

const props = defineProps<{
  item: NoteCard
  color?: string
}>()

const emit = defineEmits<{ view: []; delete: [] }>()

const ACTIONS = [{ value: 'delete', label: 'Delete', icon: 'lucide:trash-2' }]

const dayOf = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })

const where = computed(() => {
  const { event_start_at: start, event_title: title, event_all_day: allDay, updated_at: updated } = props.item
  if (!start) return { event: null, when: `Edited ${dayOf(new Date(updated))}` }

  const at = startOf({ start_at: start, all_day: Boolean(allDay) })
  return { event: title?.trim() || '(No title)', when: allDay ? dayOf(at) : `${dayOf(at)}, ${timeOf(at)}` }
})
</script>

<template>
  <div
    class="flex min-h-36 min-w-0 cursor-pointer flex-col rounded-xl border border-border p-4 transition-colors hover:border-primary"
    role="button"
    tabindex="0"
    data-testid="note-card"
    @click="emit('view')"
    @keydown.enter.self.prevent="emit('view')"
    @keydown.space.self.prevent="emit('view')"
  >
    <div class="flex items-start justify-between gap-2">
      <p class="min-w-0 pt-0.5 text-base leading-snug font-medium wrap-anywhere line-clamp-2">{{ item.title }}</p>
      <div class="-mt-1 -mr-2" @click.stop>
        <SupaDropdown
          :items="ACTIONS"
          :ui="{ trigger: 'size-8 min-w-8 justify-center border-none p-0 shadow-none! pointer-coarse:size-11 pointer-coarse:min-w-11' }"
          @update:model-value="(action) => action === 'delete' && emit('delete')"
        >
          <template #menuTrigger>
            <span class="sr-only">More</span>
            <SupaIcon size="sm" name="lucide:ellipsis" />
          </template>
        </SupaDropdown>
      </div>
    </div>

    <SupaRichText :content="item.content" :line-clamp="3" size="sm" class="mt-1 text-black/60" />

    <p class="mt-auto flex items-center gap-2 pt-3 text-[13px] text-black/60">
      <span v-if="where.event" class="size-2 shrink-0 rounded-full" :style="{ backgroundColor: color }" />
      <span v-if="where.event" class="min-w-0 truncate">{{ where.event }}</span>
      <span v-if="item.event_count > 1" class="shrink-0" data-testid="note-event-count">+{{ item.event_count - 1 }}</span>
      <span class="shrink-0">{{ where.when }}</span>
    </p>
  </div>
</template>
