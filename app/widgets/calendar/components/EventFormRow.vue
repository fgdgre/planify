<script setup lang="ts">
defineProps<{ icon: string; removes?: string; top?: boolean }>()
defineEmits<{ remove: [] }>()
</script>

<template>
  <div class="group flex gap-3 border-t border-black/8 py-1.5" :class="top ? 'items-start' : 'items-center'">
    <SupaIcon :name="icon" :ui="{ icon: ['size-[18px] shrink-0 text-black/50', top && 'mt-2.5'].filter(Boolean).join(' ') }" />
    <div class="min-w-0 flex-1">
      <slot />
    </div>
    <button
      v-if="removes"
      type="button"
      class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-black/45 hover:bg-foreground/5 hover:text-foreground pointer-coarse:size-11"
      :aria-label="`Remove ${removes}`"
      @click="$emit('remove')"
    >
      <SupaIcon name="lucide:x" :ui="{ icon: 'size-4' }" />
    </button>
  </div>
</template>
