<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { NotesList, useNotes, useNotesStore } from '@features/notes'
import type { NotesLinkedFilter } from '@features/notes'

definePageMeta({
  layout: 'app',
  title: 'Notes',
})

const notesStore = useNotesStore()
const { search, filters, hasActiveFilters, hasMore, loading } = storeToRefs(notesStore)
const { refreshNotes, loadMoreNotes } = useNotes()

const route = useRoute()
const router = useRouter()

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')

useInfiniteScroll(
  scrollContainer,
  () => loadMoreNotes(),
  {
    distance: 200,
    canLoadMore: () => hasMore.value && !loading.value,
  }
)

await refreshNotes()

const searchInput = ref(search.value)
const debouncedRefresh = useDebounceFn(() => refreshNotes(), 350)

watch(searchInput, (val) => {
  notesStore.setSearch(val)
  debouncedRefresh()
})

const setLinkedFilter = (linked: NotesLinkedFilter) => {
  if (filters.value.linked === linked) return
  notesStore.setFilters({ linked })
  refreshNotes()
}

const dateRange = ref<{ start?: Date; end?: Date }>({
  start: filters.value.dateFrom ? new Date(filters.value.dateFrom) : undefined,
  end: filters.value.dateTo ? new Date(filters.value.dateTo) : undefined,
})

watch(
  dateRange,
  (val) => {
    const start = val?.start ?? undefined
    const end = val?.end ?? undefined
    const endOfDay = end ? new Date(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1).getTime() - 1) : null
    notesStore.setFilters({
      dateFrom: start ? start.toISOString() : null,
      dateTo: endOfDay ? endOfDay.toISOString() : null,
    })
    refreshNotes()
  },
  { deep: true }
)

const clearFilters = () => {
  searchInput.value = ''
  dateRange.value = { start: undefined, end: undefined }
  notesStore.resetFilters()
  refreshNotes()
}

const linkedOptions: { value: NotesLinkedFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'linked', label: 'Linked to event' },
  { value: 'unlinked', label: 'Standalone' },
]

const openCreateNote = async () => {
  await router.replace({
    query: {
      ...route.query,
      noteId: undefined,
      noteAction: 'create',
      action: undefined,
    },
  })
}
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton color="primary" v-bind="trackClick('notes_new_note')" @click="openCreateNote">
      Create Note
    </SupaButton>
  </Teleport>

  <div ref="scrollContainer" class="flex flex-col flex-1 overflow-auto">
    <div class="flex flex-col flex-1 p-3 tablet:p-4 gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <SupaInput
          v-model="searchInput"
          placeholder="Search notes..."
          leading-icon="lucide:search"
          :ui="{ wrapper: 'w-full tablet:w-fit' }"
        />

        <SupaSegmented
          :model-value="filters.linked"
          :options="linkedOptions"
          @update:model-value="setLinkedFilter"
        />

        <SupaDatePickerRange
          v-model="dateRange"
          :ui="{ modal: 'z-100' }"
        />

        <SupaButton
          v-if="hasActiveFilters"
          outline
          icon="lucide:x"
          :ui="{ button: 'border-border text-foreground hover:bg-placeholder/10' }"
          @click="clearFilters"
        >
          Clear filters
        </SupaButton>
      </div>

      <NotesList />
    </div>
  </div>
</template>
