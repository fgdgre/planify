<script setup lang="ts" generic="T extends string">
defineProps<{
  options: { value: T; label: string; icon?: string }[]
  label: string
  columns?: 2 | 3 | 4
  testIdPrefix?: string
}>()

const model = defineModel<T | ''>({ required: true })
</script>

<template>
  <div class="grid w-full gap-1.5" :class="{ 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[columns ?? 3]" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="flex min-h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-1.5 text-[13px] font-medium transition-colors pointer-coarse:min-h-11"
      :class="model === option.value ? 'border-primary bg-primary text-[#18181b]' : 'border-border bg-background text-black/70 hover:border-primary hover:text-foreground'"
      :aria-pressed="model === option.value"
      :data-testid="testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined"
      @click="model = option.value"
    >
      <SupaIcon v-if="option.icon" :name="option.icon" :ui="{ icon: 'size-3.5 shrink-0' }" />
      <span class="truncate">{{ option.label }}</span>
    </button>
  </div>
</template>
