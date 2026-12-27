<script setup lang="ts">
import type { NoteCard } from '@shared/types/note'
import NotesItem from './NotesItem.vue'
import { useNoteGroups } from '../composables/note-groups'
import { useNotes } from '../composables/notes'
import { groupByMonth } from '../helpers/by-month'
import { NOTE_SECTIONS, useNotesStore } from '../stores/notes'
import type { NoteSection } from '../stores/notes'

defineProps<{ colorOf: (note: NoteCard) => string | undefined }>()

const TITLES: Record<NoteSection, string> = { coming: 'Coming meetings', past: 'Past meetings', alone: 'On their own' }

const store = useNotesStore()
const { tab, lists, totals, loading, isLoaded, hasMore, isFiltering } = storeToRefs(store)
const { show } = useNoteGroups()
const { deleteNote } = useNotes()
const route = useRoute()
const router = useRouter()

const open = (note: NoteCard) => router.replace({ query: { ...route.query, noteId: note.id, noteAction: undefined, action: undefined } })

const groups = computed(() => {
  if (tab.value === 'all') {
    return NOTE_SECTIONS
      .filter((section) => lists.value[section].length)
      .map((section) => ({ label: TITLES[section], items: lists.value[section], section, hidden: totals.value[section] - lists.value[section].length }))
  }

  const items = lists.value[tab.value]
  if (tab.value === 'past') return groupByMonth(items).map((group) => ({ ...group, section: null, hidden: 0 }))
  return items.length ? [{ label: TITLES[tab.value], items, section: null, hidden: 0 }] : []
})
</script>

<template>
  <div class="flex flex-1 flex-col" :aria-busy="loading">
    <div v-if="!isLoaded" class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3 pt-4">
      <SupaSkeleton v-for="n in 6" :key="n" class="h-36 rounded-xl" />
    </div>

    <div v-else-if="!groups.length" class="flex flex-1 items-center justify-center p-10 text-center text-sm text-black/60">
      <div v-if="isFiltering">
        <p>No note matches this.</p>
        <button type="button" class="mt-2 cursor-pointer font-medium text-primary-deep hover:underline" @click="store.clearFilters()">Clear all filters</button>
      </div>
      <p v-else>No notes here yet. Write one, or add it to a meeting in the calendar.</p>
    </div>

    <section v-for="group in groups" v-else :key="group.label" data-testid="note-group">
      <div class="flex items-baseline justify-between gap-3 pt-6 pb-2.5">
        <h2 class="text-sm font-medium text-black/60">{{ group.label }}</h2>
        <button
          v-if="group.section && group.hidden > 0"
          type="button"
          class="cursor-pointer text-sm font-medium text-primary-deep hover:underline"
          @click="show(group.section)"
        >
          Show all {{ totals[group.section] }}
        </button>
      </div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
        <NotesItem v-for="note in group.items" :key="note.id" :item="note" :color="colorOf(note)" @view="open(note)" @delete="deleteNote(note.id)" />
      </div>
    </section>

    <div v-if="hasMore && loading" class="flex items-center justify-center py-6">
      <SupaSpinner />
    </div>
  </div>
</template>
