<script setup lang="ts">
const emit = defineEmits<{ delete: [] }>()

const ACTIONS = [{ value: 'delete', label: 'Delete note', icon: 'lucide:trash-2' }]
</script>

<template>
  <SupaDropdown
    :items="ACTIONS"
    ghost
    :ui="{ trigger: 'size-9 min-w-9 pointer-coarse:size-11 pointer-coarse:min-w-11', menuContent: 'z-1000' }"
    test-id="note-actions"
    @update:model-value="(action) => action === 'delete' && emit('delete')"
  >
    <template #menuTrigger>
      <span class="sr-only">More</span>
      <SupaIcon size="sm" name="lucide:ellipsis" />
    </template>
  </SupaDropdown>
</template>
