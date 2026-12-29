<script setup lang="ts">
import { useEventTemplates } from '../composables/event-templates'

const SHOWN = 5

defineProps<{ error?: string }>()

const noteId = defineModel<string | null>({ required: true })

const { loadNotes } = useEventTemplates()
const notes = ref<{ id: string; title: string }[]>([])
const term = ref('')

const chosen = computed(() => notes.value.find(({ id }) => id === noteId.value))
const found = computed(() => {
  const wanted = term.value.trim().toLowerCase()
  return notes.value.filter(({ title }) => title.toLowerCase().includes(wanted)).slice(0, SHOWN)
})

onMounted(async () => {
  notes.value = await loadNotes()
})
</script>

<template>
  <div v-if="chosen" class="flex items-center justify-between gap-3 rounded-md border border-border py-1 pr-1 pl-3" data-testid="template-note-chosen">
    <p class="truncate text-sm">{{ chosen.title }}</p>
    <SupaButton variant="transparent" size="sm" :ui="{ button: 'shrink-0' }" @click="noteId = null">Change</SupaButton>
  </div>
  <div v-else class="space-y-2">
    <SupaInput v-model="term" placeholder="Find a note" leading-icon="lucide:search" :error-message="error" :highlight-error="!!error" test-id="template-note-search" />
    <ul class="divide-y divide-border rounded-md border border-border">
      <li v-for="note in found" :key="note.id">
        <button type="button" class="min-h-9 w-full cursor-pointer truncate px-3 text-left text-sm hover:bg-primary-soft pointer-coarse:min-h-11" data-testid="template-note-option" @click="noteId = note.id">
          {{ note.title }}
        </button>
      </li>
      <li v-if="!found.length" class="px-3 py-2 text-sm text-black/60">No note with this title.</li>
    </ul>
  </div>
</template>
