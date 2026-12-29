<script setup lang="ts">
import { isPriority, PRIORITY_ITEMS } from '@shared/lib/priority'
import { usePriorities } from '../composables/priorities'
import { useSources } from '../composables/sources'

const { sources } = useSources()
const { defaultOf, saveDefault, loading } = usePriorities()

const save = (sourceId: string, value: unknown) => {
  if (isPriority(value)) void saveDefault(sourceId, value)
}
</script>

<template>
  <div class="divide-y divide-border rounded-md border border-border">
    <div v-for="source in sources" :key="source.id" class="flex items-center justify-between gap-4 p-4" :data-testid="`priority-source-${source.id}`">
      <div class="flex min-w-0 items-center gap-3">
        <span class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: source.color }" />
        <div class="min-w-0">
          <p class="truncate text-sm font-medium" :title="source.label">{{ source.label }}</p>
          <p v-if="source.email && source.email !== source.label" class="truncate text-xs text-muted-foreground" :title="source.email">{{ source.email }}</p>
        </div>
      </div>

      <SupaDropdown
        :model-value="defaultOf(source.id)"
        :items="PRIORITY_ITEMS"
        :disabled="loading"
        :ui="{ wrapper: 'shrink-0', trigger: 'w-32 pointer-coarse:min-h-11' }"
        :test-id="`priority-default-${source.id}`"
        @update:model-value="(value) => save(source.id, value)"
      />
    </div>
  </div>
</template>
