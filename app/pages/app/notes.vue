<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { useCalendarFiltersStore, useEventFilter } from '@entities/calendar'
import { NotePage, NotesList, useNoteGroups, useNotesStore } from '@features/notes'
import { useSources } from '@features/settings'
import { NOTE_PAGE_MEDIA_QUERY } from '@shared/constants/breakpoints'
import type { NoteCard } from '@shared/types/note'

definePageMeta({
  layout: 'app',
  title: 'Notes',
  middleware: ['google-calendar-events'],
})

const store = useNotesStore()
const { tab, search, filter, lists, hasMore, loading, isFiltering, changes } = storeToRefs(store)
const { refresh, loadMore } = useNoteGroups()
const { options } = storeToRefs(useCalendarFiltersStore())
const { loadOptions } = useEventFilter()
const { sources, sourceOf } = useSources()

const route = useRoute()
const router = useRouter()

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')
useInfiniteScroll(scrollContainer, () => loadMore(), { distance: 300, canLoadMore: () => hasMore.value && !loading.value })

const people = computed(() => (options.value?.people ?? []).map(({ email, name }) => ({ value: email, label: name ?? email, hint: name ? email : undefined })))
const accounts = computed(() => sources.value.filter(({ email }) => email).map(({ id, label, email, color }) => ({ value: id, label, hint: email === label ? undefined : email, color })))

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

const isWide = useMediaQuery(NOTE_PAGE_MEDIA_QUERY)
const lastOpened = ref('')
const shownIds = computed(() => [...lists.value.coming, ...lists.value.past, ...lists.value.alone].map(({ id }) => id))

watch(() => route.query.noteId, (id) => {
  if (typeof id === 'string') lastOpened.value = id
}, { immediate: true })

watch([isWide, shownIds, loading, () => route.query], () => {
  const { noteId, noteAction, action, eventId } = route.query
  if (!isWide.value || loading.value || noteId || noteAction || action || eventId) return

  const next = shownIds.value.find((id) => id === lastOpened.value) ?? shownIds.value[0]
  if (next) void router.replace({ query: { ...route.query, noteId: next } })
}, { immediate: true })

const openCreateNote = () => router.replace({ query: { ...route.query, noteId: undefined, noteAction: 'create', action: undefined } })
</script>

<template>
  <Teleport to="#page-header-actions" defer>
    <SupaButton color="primary" v-bind="trackClick('notes_new_note')" @click="openCreateNote">
      Create Note
    </SupaButton>
  </Teleport>

  <div class="flex min-h-0 flex-1">
    <div class="flex w-full min-w-0 shrink-0 flex-col border-border" :class="isWide && 'max-w-[360px] border-r'">
      <div class="shrink-0 space-y-2 border-b border-border p-3" data-testid="notes-toolbar">
        <SupaInput
          :model-value="search"
          placeholder="Search notes and people"
          leading-icon="lucide:search"
          test-id="notes-search"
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
            :ui="{ wrapper: 'min-w-0', trigger: 'max-w-36 pointer-coarse:min-h-11', menuContent: 'z-50 max-w-72', itemsList: 'max-h-72' }"
            :test-id="`notes-${field.name}`"
            @update:model-value="store.setFilter({ [field.name]: $event || undefined })"
          />
          <SupaButton v-if="isFiltering" variant="transparent" size="sm" class="ml-auto shrink-0" @click="store.clearFilters()">Clear</SupaButton>
        </div>
      </div>

      <div ref="scrollContainer" class="relative flex min-h-0 flex-1 flex-col overflow-auto scrollbar-thin scrollbar-muted" data-testid="notes-scroll">
        <div class="flex flex-1 flex-col px-1.5 pb-12">
          <NotesList :color-of="colorOf" />
        </div>
      </div>
    </div>

    <div v-if="isWide" class="min-w-0 flex-1">
      <NotePage :color-of="(id) => sourceOf(id)?.color" />
    </div>
  </div>
</template>
