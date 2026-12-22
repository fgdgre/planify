<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue'

const props = defineProps<{
  options: { value: string; label: string }[]
  active: string
  label: string
  testIdPrefix?: string
}>()

defineEmits<{ select: [value: string] }>()

const nav = useTemplateRef<HTMLElement>('nav')

const showActiveTab = async () => {
  await nextTick()

  const tab = nav.value?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!nav.value || !tab || nav.value.scrollWidth <= nav.value.clientWidth) return

  nav.value.scrollTo({ left: tab.offsetLeft - (nav.value.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' })
}

watch(() => props.active, showActiveTab)
</script>

<template>
  <nav
    ref="nav"
    :aria-label="label"
    class="relative flex gap-1 overflow-x-auto [scrollbar-width:none] desk:flex-col desk:overflow-visible"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :aria-current="active === option.value ? 'true' : undefined"
      class="touch-hitbox shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium transition-colors"
      :class="active === option.value
        ? 'bg-primary/15 text-foreground'
        : 'text-muted-foreground hover:bg-muted-background hover:text-foreground'"
      :data-testid="testIdPrefix ? `${testIdPrefix}-${option.value}` : undefined"
      @click="$emit('select', option.value)"
    >
      {{ option.label }}
    </button>
  </nav>
</template>
