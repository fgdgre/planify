<script setup lang="ts" generic="T extends string">
defineProps<{
  options: { value: T; label: string; icon?: string }[]
  label: string
  columns?: 2 | 3 | 4 | 7
  testIdPrefix?: string
}>()

const model = defineModel<T | '' | T[]>({ required: true })

const isChosen = (value: T) => (Array.isArray(model.value) ? model.value.includes(value) : model.value === value)

const choose = (value: T) => {
  if (!Array.isArray(model.value)) model.value = value
  else model.value = isChosen(value) ? model.value.filter((other) => other !== value) : [...model.value, value]
}
</script>

<template>
  <div class="grid w-full gap-1.5" :class="{ 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4', 7: 'grid-cols-7' }[columns ?? 3]" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="flex min-h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-md border text-[13px] font-medium transition-colors pointer-coarse:min-h-11"
      :class="[
        columns === 7 ? 'px-0.5' : 'px-1.5',
        isChosen(option.value) ? 'border-primary bg-primary text-[#18181b]' : 'border-border bg-background text-black/70 hover:border-primary hover:text-foreground',
      ]"
      :aria-pressed="isChosen(option.value)"
      :data-testid="testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined"
      @click="choose(option.value)"
    >
      <SupaIcon v-if="option.icon" :name="option.icon" :ui="{ icon: 'size-3.5 shrink-0' }" />
      <span class="truncate">{{ option.label }}</span>
    </button>
  </div>
</template>
