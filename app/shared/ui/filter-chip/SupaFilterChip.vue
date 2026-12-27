<script setup lang="ts" generic="T extends string">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'

interface Option {
  value: T
  label: string
  hint?: string
  count?: number
  color?: string
}

const SEARCH_FROM = 8

const props = defineProps<{
  label: string
  options: Option[]
  emptyText?: string
  testId?: string
}>()

const model = defineModel<T | undefined>()

const isOpen = ref(false)
const query = ref('')

const chosen = computed(() => props.options.find((option) => option.value === model.value))
const hasSearch = computed(() => props.options.length > SEARCH_FROM)
const shown = computed(() => {
  const wanted = query.value.trim().toLowerCase()
  return wanted ? props.options.filter(({ label, hint }) => `${label} ${hint ?? ''}`.toLowerCase().includes(wanted)) : props.options
})

const choose = (value: T) => {
  model.value = model.value === value ? undefined : value
  isOpen.value = false
}

watch(isOpen, () => {
  query.value = ''
})
</script>

<template>
  <PopoverRoot v-model:open="isOpen">
    <div
      class="flex h-9 shrink-0 items-center rounded-full border text-sm transition-colors pointer-coarse:h-11"
      :class="model ? 'border-primary bg-primary-soft font-medium text-primary-deep' : 'border-border hover:border-primary'"
    >
      <PopoverTrigger class="flex h-full cursor-pointer items-center gap-1.5 rounded-full pl-3.5" :class="model ? 'pr-1' : 'pr-3'" :data-testid="testId">
        <span v-if="chosen?.color" class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: chosen.color }" />
        <span class="max-w-44 truncate"><span v-if="model" class="sr-only">{{ label }}: </span>{{ chosen?.label ?? model ?? label }}</span>
        <SupaIcon v-if="!model" name="lucide:chevron-down" :ui="{ icon: 'size-3.5 opacity-60' }" />
      </PopoverTrigger>
      <button
        v-if="model"
        type="button"
        class="flex h-full w-8 pointer-coarse:w-11 cursor-pointer items-center justify-center rounded-full hover:opacity-70"
        :aria-label="`Remove filter: ${label}`"
        @click="model = undefined"
      >
        <SupaIcon name="lucide:x" :ui="{ icon: 'size-3.5' }" />
      </button>
    </div>

    <PopoverPortal>
      <PopoverContent
        align="start"
        :side-offset="6"
        :collision-padding="12"
        class="z-50 flex max-h-(--reka-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] flex-col rounded-lg border border-border bg-background p-1.5 shadow-lg"
      >
        <input
          v-if="hasSearch"
          v-model="query"
          type="search"
          :placeholder="`Find ${label.toLowerCase()}`"
          class="mb-1 h-9 shrink-0 rounded-md border border-border px-3 text-sm outline-none focus:border-primary"
        >
        <div class="max-h-72 overflow-y-auto">
          <button
            v-for="option in shown"
            :key="option.value"
            type="button"
            class="flex min-h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-primary-soft pointer-coarse:min-h-11"
            :class="model === option.value && 'bg-primary-soft font-medium'"
            :aria-pressed="model === option.value"
            @click="choose(option.value)"
          >
            <span v-if="option.color" class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: option.color }" />
            <span class="min-w-0 flex-1">
              <span class="block truncate">{{ option.label }}</span>
              <span v-if="option.hint" class="block truncate text-xs font-normal text-black/60">{{ option.hint }}</span>
            </span>
            <span v-if="option.count !== undefined" class="shrink-0 text-xs font-normal tabular-nums text-black/60">{{ option.count }}</span>
          </button>
          <p v-if="!shown.length" class="px-2.5 py-3 text-sm text-black/60">{{ query ? 'Nothing found.' : emptyText ?? 'Nothing to choose yet.' }}</p>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
