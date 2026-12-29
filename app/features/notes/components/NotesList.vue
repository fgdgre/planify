<script setup lang="ts">
import type { NoteCard } from '@shared/types/note'
import NotesItem from './NotesItem.vue'
import { useNoteGroups } from '../composables/note-groups'
import { groupByMonth } from '../helpers/by-month'
import { NOTE_SECTIONS, useNotesStore } from '../stores/notes'
import type { NoteSection } from '../stores/notes'

defineProps<{ colorOf: (note: NoteCard) => string | undefined }>()

const TITLES: Record<NoteSection, string> = { coming: 'Coming meetings', past: 'Past meetings', alone: 'On their own' }

const store = useNotesStore()
const { tab, lists, totals, loading, isLoaded, hasMore, isFiltering } = storeToRefs(store)
const { show } = useNoteGroups()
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
    <button v-if="tab !== 'all'" type="button" class="mx-1 mt-2 flex min-h-9 w-fit cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary-deep hover:bg-primary-soft pointer-coarse:min-h-11" data-testid="notes-back" @click="show('all')">
      <SupaIcon name="lucide:arrow-left" :ui="{ icon: 'size-4' }" />
      All notes
    </button>

    <div v-if="!isLoaded" class="space-y-2 pt-4">
      <SupaSkeleton v-for="n in 6" :key="n" class="h-18 rounded-lg" />
    </div>

    <div v-else-if="!groups.length" class="p-8 text-center text-sm text-black/60">
      <template v-if="isFiltering">
        <p>No note matches this.</p>
        <button type="button" class="mt-2 cursor-pointer font-medium text-primary-deep hover:underline" @click="store.clearFilters()">Clear all filters</button>
      </template>
      <p v-else>No notes here yet. Write one, or add it to a meeting in the calendar.</p>
    </div>

    <section v-for="group in groups" v-else :key="group.label" data-testid="note-group">
      <h2 class="flex items-baseline justify-between px-3 pt-5 pb-1.5 text-[13px] font-medium text-black/60">
        {{ group.label }}
        <span v-if="group.section" class="font-normal tabular-nums">{{ totals[group.section] }}</span>
      </h2>
      <NotesItem v-for="note in group.items" :key="note.id" :item="note" :color="colorOf(note)" :is-open="note.id === route.query.noteId" @view="open(note)" />
      <button
        v-if="group.section && group.hidden > 0"
        type="button"
        class="min-h-9 cursor-pointer px-3 text-sm font-medium text-primary-deep hover:underline pointer-coarse:min-h-11"
        :data-testid="`notes-more-${group.section}`"
        @click="show(group.section)"
      >
        Show all {{ totals[group.section] }}
      </button>
    </section>

    <div v-if="hasMore && loading" class="flex items-center justify-center py-6">
      <SupaSpinner />
    </div>
  </div>
</template>
