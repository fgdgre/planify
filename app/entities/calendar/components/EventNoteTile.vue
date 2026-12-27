<script lang="ts" setup>
import type { Note } from '@shared/types/note'

defineProps<{
  note: Note
  isOpen?: boolean
}>()

defineEmits<{ open: [note: Note] }>()
</script>

<template>
  <div
    role="button"
    tabindex="0"
    class="flex w-full cursor-pointer gap-3 rounded-lg border bg-background p-3 text-left transition-colors hover:border-primary"
    :class="isOpen ? 'border-primary-deep ring-1 ring-primary-deep' : 'border-border'"
    :aria-current="isOpen || undefined"
    data-testid="event-note-tile"
    @click="$emit('open', note)"
    @keydown.enter.self.prevent="$emit('open', note)"
    @keydown.space.self.prevent="$emit('open', note)"
  >
    <SupaIcon name="lucide:pencil" :ui="{ icon: 'mt-1 size-3.5 shrink-0 text-primary-deep' }" />
    <div class="min-w-0 flex-1">
      <p class="text-sm font-medium wrap-anywhere">{{ note.title }}</p>
      <SupaRichText :content="note.content" :line-clamp="3" size="xs" class="text-black/60" />
    </div>
  </div>
</template>
