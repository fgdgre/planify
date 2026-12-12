<script lang="ts" setup>
import { ref } from 'vue'
import type { Note } from '@shared/types/note'

const props = defineProps<{
  note: Note
  clickable?: boolean
  expandInline?: boolean
}>()

const emit = defineEmits<{
  open: [note: Note]
}>()

const expanded = ref(false)

const handleClick = () => {
  if (!props.clickable) return
  if (props.expandInline) {
    expanded.value = !expanded.value
    return
  }
  emit('open', props.note)
}
</script>

<template>
  <div
    class="w-full rounded-md border border-border bg-placeholder/10 p-3 space-y-1 text-left"
    :class="clickable && 'cursor-pointer transition-colors hover:border-primary/40 hover:bg-background'"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    :aria-expanded="clickable && expandInline ? expanded : undefined"
    data-testid="event-note-tile"
    @click="handleClick"
    @keydown.enter.self.prevent="handleClick"
    @keydown.space.self.prevent="handleClick"
  >
    <div class="flex items-start justify-between gap-2">
      <p class="text-sm font-medium text-foreground">{{ note.title }}</p>
      <SupaIcon
        v-if="clickable && expandInline"
        name="lucide:chevron-down"
        size="xs"
        class="mt-0.5 shrink-0 text-placeholder transition-transform"
        :class="expanded && 'rotate-180'"
      />
    </div>
    <SupaRichText
      :content="note.content"
      :line-clamp="expanded ? undefined : 3"
      size="xs"
      class="text-placeholder"
    />
    <button
      v-if="expanded"
      type="button"
      class="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-primary-deep"
      data-testid="event-note-edit"
      @click.stop="emit('open', note)"
    >
      <SupaIcon name="lucide:pencil" size="xs" />
      Edit note
    </button>
  </div>
</template>
