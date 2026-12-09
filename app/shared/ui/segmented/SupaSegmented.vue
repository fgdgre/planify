<script setup lang="ts" generic="T extends string">
defineProps<{
  options: { value: T; label: string }[]
  testIdPrefix?: string
}>()

const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="flex h-9 shrink-0 items-center gap-1 rounded-md border border-border p-1" role="tablist">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      :aria-selected="model === option.value"
      class="touch-hitbox h-full rounded px-3 text-xs font-medium transition-colors"
      :class="model === option.value
        ? 'bg-primary text-[#18181b]'
        : 'text-placeholder hover:text-foreground'"
      :data-testid="testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
