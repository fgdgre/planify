<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ show: []; remove: [] }>()
</script>

<template>
  <div class="flex items-center gap-2">
    <button type="button" class="min-h-9 min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline max-tablet:text-base pointer-coarse:min-h-11" data-testid="event-form-note" @click="emit('show')">
      {{ title }}
    </button>
    <SupaButton variant="transparent" size="sm" icon="lucide:x" aria-label="Remove the note" :ui="{ button: '-mr-2 w-8 shrink-0 text-black/50 hover:bg-foreground/5 hover:text-foreground pointer-coarse:-mr-3.5 pointer-coarse:size-11', icon: 'size-4' }" @click="emit('remove')" />
  </div>
</template>
