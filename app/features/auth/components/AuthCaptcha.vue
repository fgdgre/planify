<script setup lang="ts">
import type { Captcha } from '../lib/captcha'

const props = defineProps<{ captcha: Captcha }>()

const box = useTemplateRef<HTMLElement>('box')

onMounted(() => {
  if (box.value) void props.captcha.mount(box.value)
})

onBeforeUnmount(() => props.captcha.unmount())
</script>

<template>
  <div v-if="captcha.isOn" ref="box" class="w-full" data-testid="auth-captcha" />
</template>
