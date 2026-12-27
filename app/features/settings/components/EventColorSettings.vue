<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { timesOf } from '@shared/lib/clock'
import { useEventColorSettings } from '@features/settings/composables/useEventColorSettings'

const { palette, sources, draft, isDirty, isLoading, isSaving, hexOf, isChosen, isOwnColor, isTaken, setColor, alike, save, discard } = useEventColorSettings()

const PREVIEW = [
  { title: 'Weekly planning', start: 9, end: 10 },
  { title: 'Client call', start: 11, end: 12 },
  { title: 'Design review', start: 13, end: 14 },
  { title: 'Focus time', start: 15, end: 17 },
]
const at = (hour: number) => new Date(2026, 0, 1, hour)
const preview = computed(() => sources.value.map((source, index) => ({ ...source, ...PREVIEW[index % PREVIEW.length]! })))
</script>

<template>
  <div class="space-y-5">
    <div v-if="isLoading" class="space-y-3">
      <SupaSkeleton v-for="n in 3" :key="n" class="h-16 w-full rounded-md" />
    </div>

    <template v-else>
      <div class="divide-y divide-border rounded-md border border-border">
        <fieldset
          v-for="source in sources"
          :key="source.key"
          class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-6"
          :data-testid="`color-source-${source.key}`"
        >
          <legend class="sr-only">Color of {{ source.label }}</legend>
          <div class="min-w-0">
            <p class="truncate text-sm font-medium" :title="source.label">{{ source.label }}</p>
            <p v-if="source.email && source.email !== source.label" class="truncate text-xs text-muted-foreground" :title="source.email">{{ source.email }}</p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center tablet:gap-1.5">
            <label
              v-for="color in palette"
              :key="color.name"
              class="relative flex size-8 cursor-pointer items-center justify-center rounded-full border-2 transition-opacity has-focus-visible:ring-2 has-focus-visible:ring-primary-deep pointer-coarse:size-9"
              :class="[isChosen(source.key, color.main) ? 'border-foreground' : 'border-transparent hover:border-border', isTaken(source.key, color.main) && !isChosen(source.key, color.main) && 'opacity-30']"
              :title="isTaken(source.key, color.main) ? `${color.name}, used by another calendar` : color.name"
            >
              <input type="radio" class="sr-only" :name="`color-${source.key}`" :checked="isChosen(source.key, color.main)" :aria-label="color.name" @change="setColor(source.key, color.hex)">
              <span class="size-5 rounded-full" :style="{ backgroundColor: color.main }" />
              <SupaIcon v-if="isChosen(source.key, color.main)" name="lucide:check" :ui="{ icon: 'absolute size-3 text-white' }" />
            </label>
            <label
              class="relative flex size-8 cursor-pointer items-center justify-center rounded-full border-2 has-focus-visible:ring-2 has-focus-visible:ring-primary-deep pointer-coarse:size-9"
              :class="isOwnColor(source.key) ? 'border-foreground' : 'border-dashed border-border'"
              title="Another color"
            >
              <span v-if="isOwnColor(source.key)" class="size-5 rounded-full" :style="{ backgroundColor: hexOf(source.key) }" />
              <SupaIcon v-else name="lucide:plus" :ui="{ icon: 'size-3.5 text-black/60' }" />
              <input type="color" class="absolute inset-0 cursor-pointer opacity-0" :value="hexOf(source.key)" :aria-label="`Another color for ${source.label}`" @input="setColor(source.key, ($event.target as HTMLInputElement).value)">
            </label>
          </div>
        </fieldset>
      </div>

      <div>
        <div class="mb-2 flex h-9 items-center justify-between gap-3" data-testid="colors-actions">
          <p v-if="alike" class="line-clamp-2 min-w-0 text-xs font-medium text-warning-deep tablet:text-sm" role="status" data-testid="colors-alike">
            {{ alike[0] }} and {{ alike[1] }} look almost the same.
          </p>
          <p v-else class="truncate text-sm font-medium text-black/60">{{ isDirty ? 'Not saved yet' : 'How it looks' }}</p>
          <div v-if="isDirty" class="flex shrink-0 items-center gap-1">
            <SupaButton variant="transparent" :disabled="isSaving" data-testid="colors-discard" @click="discard">Discard</SupaButton>
            <SupaButton color="primary" :loading="isSaving" data-testid="colors-save" v-bind="trackClick('settings_save')" @click="save">Save</SupaButton>
          </div>
        </div>
        <div class="grid gap-2 tablet:grid-cols-2">
          <div
            v-for="event in preview"
            :key="event.key"
            class="min-w-0 rounded-md border-l-[3px] px-2.5 py-1.5 text-xs leading-snug"
            :style="{ backgroundColor: draft[event.key]?.lightColors.container, borderColor: draft[event.key]?.lightColors.main, color: draft[event.key]?.lightColors.onContainer }"
          >
            <p class="truncate font-semibold">{{ event.title }}</p>
            <p class="truncate">{{ timesOf(at(event.start), at(event.end)) }}, {{ event.label }}</p>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
