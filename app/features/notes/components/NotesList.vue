<script setup lang="ts">
import type { NoteCard } from '@shared/types/note'
import NotesItem from './NotesItem.vue'
import { useNoteGroups } from '../composables/note-groups'
import { useNotes } from '../composables/notes'
import { groupByMonth } from '../helpers/by-month'
import { NOTE_SECTIONS, NOTES_PAGE_SIZE, notesPreviewSize, useNotesStore } from '../stores/notes'
import type { NoteSection } from '../stores/notes'

defineProps<{ colorOf: (note: NoteCard) => string | undefined }>()

const TITLES: Record<NoteSection, string> = { coming: 'Coming meetings', past: 'Past meetings', alone: 'On their own' }

const store = useNotesStore()
const { lists, totals, closed, loading, isLoaded, isFiltering } = storeToRefs(store)
const { loadMore } = useNoteGroups()
const { deleteNote } = useNotes()
const route = useRoute()
const router = useRouter()

const open = (note: NoteCard) => router.replace({ query: { ...route.query, noteId: note.id, noteAction: undefined, action: undefined } })

const groups = computed(() =>
  NOTE_SECTIONS.filter((section) => lists.value[section].length).map((section) => {
    const items = lists.value[section]
    const isLong = items.length > notesPreviewSize()

    return {
      section,
      title: TITLES[section],
      total: totals.value[section],
      isOpen: !closed.value.includes(section),
      parts: section === 'past' && isLong ? groupByMonth(items) : [{ label: '', items }],
      more: Math.min(NOTES_PAGE_SIZE, totals.value[section] - items.length),
      isLong,
    }
  }),
)

const showLess = async (section: NoteSection) => {
  store.showLess(section)
  await nextTick()
  document.getElementById(`notes-${section}`)?.scrollIntoView({ block: 'nearest' })
}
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

    <section v-for="group in groups" v-else :key="group.section" class="border-b border-black/8 pb-5 last:border-b-0" data-testid="note-group">
      <h2 :id="`notes-${group.section}`" class="sticky top-0 z-10 -mx-1 bg-background pt-4 pb-2">
        <button
          type="button"
          class="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-1 text-base font-medium hover:text-primary-deep pointer-coarse:min-h-11"
          :aria-expanded="group.isOpen"
          :data-testid="`notes-section-${group.section}`"
          @click="store.toggle(group.section)"
        >
          <SupaIcon name="heroicons:chevron-down" :ui="{ icon: ['size-4 shrink-0 text-black/50 transition-transform', !group.isOpen && '-rotate-90'].filter(Boolean).join(' ') }" />
          {{ group.title }}
          <span class="rounded-full bg-foreground/5 px-2 py-0.5 text-xs font-normal text-black/60 tabular-nums">{{ group.total }}</span>
        </button>
      </h2>

      <template v-if="group.isOpen">
        <template v-for="part in group.parts" :key="part.label">
          <h3 v-if="part.label" class="pt-3 pb-2 text-sm text-black/60 first-of-type:pt-0">{{ part.label }}</h3>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-3">
            <NotesItem v-for="note in part.items" :key="note.id" :item="note" :color="colorOf(note)" @view="open(note)" @delete="deleteNote(note.id)" />
          </div>
        </template>

        <div v-if="group.more > 0 || group.isLong" class="flex items-center gap-2 pt-3">
          <SupaButton v-if="group.more > 0" outline size="sm" :loading="loading" :test-id="`notes-more-${group.section}`" @click="loadMore(group.section)">
            Show {{ group.more }} more
          </SupaButton>
          <SupaButton v-if="group.isLong" variant="transparent" size="sm" :test-id="`notes-less-${group.section}`" @click="showLess(group.section)">Show less</SupaButton>
        </div>
      </template>
    </section>
  </div>
</template>
