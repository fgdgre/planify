<script setup lang="ts">
import { isPriority, PRIORITY_ITEMS, priorityLabel, type EventPriority } from '@shared/lib/priority'
import PriorityMark from './PriorityMark.vue'

const DEFAULT = 'default'
const SCOPES = [
  { value: 'all' as const, label: 'All dates' },
  { value: 'one' as const, label: 'This date' },
]

const props = defineProps<{
  chosen?: EventPriority
  fallback: EventPriority
  effective: EventPriority
  repeats?: boolean
}>()

const emit = defineEmits<{ change: [priority: EventPriority | null, wholeSeries: boolean] }>()

const scope = ref<'all' | 'one'>('all')
const items = computed(() => [...PRIORITY_ITEMS, { value: DEFAULT, label: 'Default from Settings', icon: 'lucide:settings', hint: priorityLabel(props.fallback) }])

const choose = (value: unknown) => emit('change', isPriority(value) ? value : null, Boolean(props.repeats) && scope.value === 'all')
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" data-testid="event-priority">
    <SupaDropdown
      :model-value="chosen ?? DEFAULT"
      :items="items"
      menu-align="start"
      :ui="{ trigger: 'min-h-9 gap-2 pointer-coarse:min-h-11', menuContent: 'z-1000' }"
      test-id="event-priority-menu"
      @update:model-value="choose"
    >
      <template #menuTrigger>
        <PriorityMark v-if="effective !== 'normal'" :priority="effective" />
        <span v-else class="text-sm">{{ priorityLabel(effective) }}</span>
        <SupaIcon name="heroicons:chevron-down" :ui="{ icon: 'size-4 shrink-0' }" />
      </template>
    </SupaDropdown>
    <SupaSegmented v-if="repeats" v-model="scope" :options="SCOPES" test-id-prefix="event-priority-scope" aria-label="Change the priority for" />
  </div>
</template>
