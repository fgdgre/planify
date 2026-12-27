<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import type { PlannedEvent } from '@entities/calendar'
import type { Note } from '@shared/types/note'
import { noteLine } from '../helpers/labels'

defineProps<{
  planned: PlannedEvent
  label: { lead: string; value: string; time: string }
  accounts: string
  color: string
  notes: Note[]
  joinLink: string | null
}>()

const emit = defineEmits<{ open: []; openNote: [note: Note] }>()
</script>

<template>
  <section
    class="grid gap-x-6 gap-y-3 rounded-2xl bg-primary-soft p-4 @2xl:grid-cols-[minmax(120px,auto)_minmax(0,1fr)_auto] @2xl:items-center @2xl:p-5"
    data-testid="home-next"
  >
    <p class="flex items-baseline gap-1.5 font-medium text-primary-deep @2xl:block">
      <span class="text-sm">{{ label.lead }}</span>
      <span class="text-xl leading-7 font-semibold tabular-nums @2xl:block @2xl:text-[28px] @2xl:leading-8">{{ label.value }}</span>
    </p>

    <div class="flex min-w-0 flex-col items-start gap-1">
      <button type="button" class="max-w-full cursor-pointer text-left text-lg leading-6 font-semibold text-black hover:underline @2xl:text-xl @2xl:leading-7" @click="emit('open')">
        {{ planned.event.title || '(No title)' }}
      </button>
      <p class="flex max-w-full items-center gap-2 text-sm text-black/65">
        <span class="size-2.5 shrink-0 rounded-full" :style="{ background: color }" />
        <span class="truncate">{{ label.time }}<template v-if="accounts">, {{ accounts }}</template></span>
      </p>
      <button
        v-if="notes[0]"
        type="button"
        class="mt-1 flex max-w-full cursor-pointer items-start gap-2 text-left text-sm text-black/80 hover:underline"
        data-testid="home-next-note"
        @click="emit('openNote', notes[0])"
      >
        <SupaIcon name="lucide:notebook-pen" :ui="{ icon: 'mt-0.5 size-4 shrink-0 text-primary-deep' }" />
        <span class="line-clamp-2">{{ noteLine(notes[0]) }}</span>
      </button>
    </div>

    <a
      v-if="joinLink"
      :href="joinLink"
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary-deep px-5 text-sm font-medium text-white transition-opacity hover:opacity-90"
      data-testid="dashboard-join-meeting"
      v-bind="trackClick('dashboard_join_meeting')"
    >
      <SupaIcon name="lucide:video" :ui="{ icon: 'size-4' }" />
      Join
    </a>
  </section>
</template>
