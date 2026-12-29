<script setup lang="ts">
import { PRIORITY_ICONS, priorityLabel, type EventPriority } from '@shared/lib/priority'

defineProps<{ priority: EventPriority; short?: boolean }>()
</script>

<template>
  <span
    v-if="PRIORITY_ICONS[priority]"
    class="inline-flex shrink-0 items-center gap-1 text-sm"
    :class="priority === 'high' ? 'font-medium text-primary-deep' : 'text-black/60'"
    :title="short ? priorityLabel(priority) : undefined"
    data-testid="priority-mark"
  >
    <SupaIcon :name="PRIORITY_ICONS[priority]!" :ui="{ icon: 'size-4 shrink-0' }" />
    <span :class="short && 'sr-only'">{{ priorityLabel(priority) }}</span>
  </span>
</template>
