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
const tabs = computed(() => TABS.map(({ value, label }) => ({ value, label: `${label} (${value === 'all' ? totalOfAll.value : totals.value[value]})` })))
const fields = computed(() => [
  { name: 'person' as const, label: 'Person', items: people.value },
  { name: 'account' as const, label: 'Account', items: accounts.value },
])

const colorOf = (note: NoteCard) => (note.event_id ? sourceOf(note.event_account_id)?.color : undefined)

const refreshSoon = useDebounceFn(refresh, 300)
watch(search, refreshSoon)
watch(filter, refresh)
watch(changes, refresh)
watch([search, filter, tab], () => scrollContainer.value?.scrollTo({ top: 0 }))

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

  <div class="flex shrink-0 items-center gap-2 border-b border-border px-3 py-3 max-tablet:flex-col max-tablet:items-stretch tablet:flex-wrap tablet:px-4" data-testid="notes-toolbar">
    <div class="max-tablet:-mx-3 max-tablet:overflow-x-auto max-tablet:px-3 max-tablet:[scrollbar-width:none]">
      <SupaSegmented :model-value="tab" :options="tabs" test-id-prefix="notes-tab" class="w-max whitespace-nowrap" @update:model-value="show" />
    </div>
    <SupaInput
      :model-value="search"
      placeholder="Search notes and people"
      leading-icon="lucide:search"
      test-id="notes-search"
      :ui="{ wrapper: 'w-full tablet:w-72' }"
      @update:model-value="store.setSearch($event)"
    />
    <div class="flex items-center gap-2">
      <SupaDropdown
        v-for="field in fields"
        :key="field.name"
        :model-value="filter[field.name] ?? ''"
        :items="field.items"
        :placeholder="field.label"
        clearable
        menu-align="start"
        :is-empty="!field.items.length"
        empty-message="People appear here after the next sync with Google."
        :ui="{ trigger: 'max-w-52', menuContent: 'z-50 max-w-72', itemsList: 'max-h-72' }"
        :test-id="`notes-${field.name}`"
        @update:model-value="store.setFilter({ [field.name]: $event || undefined })"
      />
      <SupaButton v-if="isFiltering" variant="transparent" @click="store.clearFilters()">Clear all</SupaButton>
    </div>
  </div>

  <div ref="scrollContainer" class="relative flex min-h-0 flex-1 flex-col overflow-auto" data-testid="notes-scroll">
    <div class="flex flex-1 flex-col px-3 pb-12 tablet:px-4">
      <NotesList :color-of="colorOf" />
    </div>
  </div>
</template>
