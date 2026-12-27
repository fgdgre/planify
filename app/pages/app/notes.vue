<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { useCalendarFiltersStore, useEventFilter } from '@entities/calendar'
import { NotesList, useNoteGroups, useNotesStore } from '@features/notes'
import type { NotesTab } from '@features/notes'
import { useSources } from '@features/settings'
import type { NoteCard } from '@shared/types/note'

definePageMeta({
  layout: 'app',
  title: 'Notes',
  middleware: ['google-calendar-events'],
})

const store = useNotesStore()
const { tab, search, filter, totals, totalOfAll, hasMore, loading, isFiltering, changes } = storeToRefs(store)
const { refresh, show, loadMore } = useNoteGroups()
const { options } = storeToRefs(useCalendarFiltersStore())
const { loadOptions } = useEventFilter()
const { sources, sourceOf } = useSources()

const route = useRoute()
const router = useRouter()

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')
useInfiniteScroll(scrollContainer, () => loadMore(), { distance: 300, canLoadMore: () => hasMore.value && !loading.value })

const people = computed(() => (options.value?.people ?? []).map(({ email, name }) => ({ value: email, label: name ?? email, hint: name ? email : undefined })))
const accounts = computed(() => sources.value.filter(({ email }) => email).map(({ id, label, email, color }) => ({ value: id, label, hint: email === label ? undefined : email, color })))

const TABS: { value: NotesTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'coming', label: 'Coming' },
  { value: 'past', label: 'Past' },
  { value: 'alone', label: 'On their own' },
]
const countOf = (value: NotesTab) => (value === 'all' ? totalOfAll.value : totals.value[value])

const colorOf = (note: NoteCard) => (note.event_id ? sourceOf(note.event_account_id)?.color : undefined)

const refreshSoon = useDebounceFn(refresh, 300)
watch(search, refreshSoon)
watch(filter, refresh)
watch(changes, refresh)

void loadOptions()
await refresh()

const openCreateNote = () => router.replace({ query: { ...route.query, noteId: undefined, noteAction: 'create', action: undefined } })
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton color="primary" v-bind="trackClick('notes_new_note')" @click="openCreateNote">
      Create Note
    </SupaButton>
  </Teleport>

  <div ref="scrollContainer" class="flex flex-1 flex-col overflow-auto" data-testid="notes-scroll">
    <div class="flex gap-2 px-3 pt-3 max-tablet:flex-col tablet:flex-wrap tablet:items-center tablet:px-4">
      <SupaInput
        :model-value="search"
        placeholder="Search notes and people"
        leading-icon="lucide:search"
        test-id="notes-search"
        :ui="{ wrapper: 'w-full tablet:w-72' }"
        @update:model-value="store.setSearch($event)"
      />
      <div class="flex items-center gap-2">
        <SupaFilterChip :model-value="filter.person" label="Person" :options="people" empty-text="People appear here after the next sync with Google." test-id="notes-person" @update:model-value="store.setFilter({ person: $event })" />
        <SupaFilterChip :model-value="filter.account" label="Account" :options="accounts" test-id="notes-account" @update:model-value="store.setFilter({ account: $event })" />
        <button v-if="isFiltering" type="button" class="h-9 shrink-0 cursor-pointer px-2 text-sm font-medium text-primary-deep hover:underline" @click="store.clearFilters()">
          Clear all
        </button>
      </div>
    </div>

    <div class="sticky top-0 z-10 flex shrink-0 gap-5 overflow-x-auto border-b border-border bg-background px-3 pt-1 [scrollbar-width:none] tablet:px-4" role="tablist" aria-label="Notes">
      <button
        v-for="option in TABS"
        :key="option.value"
        type="button"
        role="tab"
        class="flex h-11 min-w-11 shrink-0 cursor-pointer items-center gap-1.5 border-b-2 text-sm font-medium transition-colors"
        :class="tab === option.value ? 'border-primary-deep text-primary-deep' : 'border-transparent text-black/60 hover:text-black'"
        :aria-selected="tab === option.value"
        :data-testid="`notes-tab-${option.value}`"
        @click="show(option.value)"
      >
        {{ option.label }}
        <span class="text-xs font-normal tabular-nums opacity-80">{{ countOf(option.value) }}</span>
      </button>
    </div>

    <div class="flex flex-1 flex-col px-3 pb-12 tablet:px-4">
      <NotesList :color-of="colorOf" />
    </div>
  </div>
</template>
