<script setup lang="ts">
import type { DemoStepCopy } from '../demo-steps'

defineProps<{ copy: DemoStepCopy }>()
</script>

<template>
  <div>
    <h3 class="mb-3 text-[34px] leading-[1.1] font-semibold tracking-[-0.035em]">{{ copy.title }}</h3>
    <p class="text-base leading-[1.55] text-placeholder">{{ copy.text }}</p>
  </div>
</template>
