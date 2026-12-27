<script setup lang="ts">
import { calendarSearchControls, INTERNAL_SOURCE_ID, registerControls, useCalendarFiltersStore } from '@entities/calendar'
import type { EventAnswer, EventKind } from '@entities/calendar'
import { useSources } from '@features/settings'
import { trackClick } from '@shared/lib/analytics'

const SUGGESTIONS = 5

const ANSWERS: { value: EventAnswer; label: string }[] = [
  { value: 'needsAction', label: 'Not answered' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'tentative', label: 'Maybe' },
  { value: 'declined', label: 'Declined' },
]

const KINDS: { value: EventKind; label: string }[] = [
  { value: 'call', label: 'With a call link' },
  { value: 'repeats', label: 'Repeats' },
  { value: 'all_day', label: 'Whole day' },
  { value: 'cancelled', label: 'Cancelled' },
]

const store = useCalendarFiltersStore()
const { searchQuery, filter, options, isFiltering } = storeToRefs(store)
const { sources } = useSources()

const people = computed(() => (options.value?.people ?? []).map(({ email, name, total }) => ({ value: email, label: name ?? email, hint: name ? email : undefined, count: total })))
const accounts = computed(() => sources.value.map(({ id, label, email, color }) => ({
  value: id,
  label,
  hint: email === label ? undefined : email,
  color,
  count: id === INTERNAL_SOURCE_ID ? options.value?.own : options.value?.accounts[id] ?? 0,
})))
const answers = computed(() => ANSWERS.map((answer) => ({ ...answer, count: options.value?.answers[answer.value] ?? 0 })))
const notes = computed(() => [
  { value: 'with' as const, label: 'With notes', count: options.value?.with_note },
  { value: 'without' as const, label: 'Without notes', count: options.value?.without_note },
])
const kinds = computed(() => KINDS.map((kind) => ({ ...kind, count: options.value?.[kind.value] })))

const isFocused = ref(false)
const wrapper = useTemplateRef('wrapper')
onClickOutside(wrapper, () => {
  isFocused.value = false
})

const suggestions = computed(() => {
  const wanted = searchQuery.value.trim().toLowerCase()
  if (!wanted || !isFocused.value) return []

  const holds = ({ label, hint }: { label: string; hint?: string }) => `${label} ${hint ?? ''}`.toLowerCase().includes(wanted)
  return [
    ...people.value.filter(holds).map((person) => ({ ...person, field: 'person' as const, color: undefined })),
    ...accounts.value.filter(holds).map((account) => ({ ...account, field: 'account' as const })),
  ].slice(0, SUGGESTIONS)
})

const pick = ({ field, value }: { field: 'person' | 'account'; value: string }) => {
  store.clearSearch()
  store.setFilter({ [field]: value })
  isFocused.value = false
}

const search = (value: string) => {
  isFocused.value = true
  store.setSearchQuery(value)
}

registerControls(calendarSearchControls, { setQuery: store.setSearchQuery })
</script>

<template>
  <div class="flex items-center gap-2 border-b border-border px-3 py-3 max-tablet:flex-col max-tablet:items-stretch tablet:flex-wrap tablet:px-4" data-testid="calendar-filters">
    <div ref="wrapper" class="relative tablet:w-72" @keydown.esc="isFocused = false">
      <SupaInput
        :model-value="searchQuery"
        placeholder="Search events and people"
        leading-icon="lucide:search"
        test-id="calendar-search"
        :ui="{ wrapper: 'w-full' }"
        @update:model-value="search"
        @focus="isFocused = true"
      />
      <div v-if="suggestions.length" class="absolute inset-x-0 top-full z-40 mt-1 rounded-lg border border-border bg-background p-1.5 shadow-lg" data-testid="search-suggestions">
        <button
          v-for="suggestion in suggestions"
          :key="`${suggestion.field}-${suggestion.value}`"
          type="button"
          class="flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-primary-soft pointer-coarse:min-h-11"
          @click="pick(suggestion)"
        >
          <span v-if="suggestion.color" class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: suggestion.color }" />
          <SupaIcon v-else name="lucide:user" :ui="{ icon: 'size-4 shrink-0 text-black/60' }" />
          <span class="min-w-0 flex-1 truncate">{{ suggestion.label }}</span>
          <span class="shrink-0 text-xs tabular-nums text-black/60">{{ suggestion.count }}</span>
        </button>
      </div>
    </div>

    <div class="flex items-center gap-2 max-tablet:-mx-3 max-tablet:overflow-x-auto max-tablet:px-3 max-tablet:[scrollbar-width:none] tablet:flex-wrap" v-bind="trackClick('calendar_filter')">
      <SupaFilterChip :model-value="filter.person" label="Person" :options="people" empty-text="People appear here after the next sync with Google." test-id="filter-person" @update:model-value="store.setFilter({ person: $event })" />
      <SupaFilterChip :model-value="filter.account" label="Account" :options="accounts" test-id="filter-account" @update:model-value="store.setFilter({ account: $event })" />
      <SupaFilterChip :model-value="filter.answer" label="My answer" :options="answers" test-id="filter-answer" @update:model-value="store.setFilter({ answer: $event })" />
      <SupaFilterChip :model-value="filter.note" label="Notes" :options="notes" test-id="filter-notes" @update:model-value="store.setFilter({ note: $event })" />
      <SupaFilterChip :model-value="filter.kind" label="More" :options="kinds" test-id="filter-more" @update:model-value="store.setFilter({ kind: $event })" />
      <button v-if="isFiltering" type="button" class="h-9 shrink-0 cursor-pointer px-2 text-sm font-medium text-primary-deep hover:underline" data-testid="filters-clear" @click="store.clearFilters()">
        Clear all
      </button>
    </div>
  </div>
</template>
