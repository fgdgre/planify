<script setup lang="ts">
import { isPriority, PRIORITY_ITEMS } from '@shared/lib/priority'
import { usePriorities } from '../composables/priorities'

const props = defineProps<{ sourceId: string; label?: string }>()

const { defaultOf, saveDefault, loading } = usePriorities()

const save = (value: unknown) => {
  if (isPriority(value)) void saveDefault(props.sourceId, value)
}
</script>

<template>
  <div>
    <p v-if="label" class="mb-1.5 text-xs text-placeholder">{{ label }}</p>
    <SupaDropdown
      :model-value="defaultOf(sourceId)"
      :items="PRIORITY_ITEMS"
      :disabled="loading"
      menu-align="start"
      :ui="{ trigger: 'w-full pointer-coarse:min-h-11' }"
      :test-id="`priority-default-${sourceId}`"
      @update:model-value="save"
    />
  </div>
</template>
