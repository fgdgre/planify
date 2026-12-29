<script setup lang="ts">
defineProps<{ icon: string; summary?: string; isEmpty?: boolean; isOpen?: boolean; testId?: string }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="border-t border-black/8 py-1.5">
    <div class="flex items-start gap-3">
      <SupaIcon :name="icon" :ui="{ icon: 'mt-[9px] size-[18px] shrink-0 text-black/50 pointer-coarse:mt-[13px]' }" />

      <button
        v-if="summary"
        type="button"
        class="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 text-left text-sm max-tablet:text-base pointer-coarse:min-h-11"
        :aria-expanded="isOpen"
        :data-testid="testId"
        @click="$emit('toggle')"
      >
        <span class="min-w-0 wrap-anywhere" :class="isEmpty && 'text-black/55'">{{ summary }}</span>
        <SupaIcon name="heroicons:chevron-down" :ui="{ icon: ['size-4 shrink-0 text-black/50 transition-transform', isOpen && 'rotate-180'].filter(Boolean).join(' ') }" />
      </button>

      <div v-else class="min-w-0 flex-1">
        <slot />
      </div>
    </div>

    <div v-if="summary && isOpen" class="pt-1.5 pb-2.5 pl-[30px]">
      <slot />
    </div>
  </div>
</template>
