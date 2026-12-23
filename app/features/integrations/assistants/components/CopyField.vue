<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ text: string; label: string; testId: string }>()

const COPIED_MS = 2000

const isCopied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

const clearTimer = () => {
  if (copiedTimer) clearTimeout(copiedTimer)
}

const copy = async () => {
  clearTimer()

  try {
    await navigator.clipboard.writeText(props.text)
    isCopied.value = true
    copiedTimer = setTimeout(() => (isCopied.value = false), COPIED_MS)
  } catch {
    isCopied.value = false
  }
}

onBeforeUnmount(clearTimer)
</script>

<template>
  <div class="group relative rounded-md border border-border bg-muted-background">
    <pre class="whitespace-pre-wrap p-3 pr-20 font-mono text-xs leading-5 [overflow-wrap:anywhere]"><code :data-testid="testId">{{ text }}</code></pre>

    <div
      class="absolute right-2 top-2 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
      :class="isCopied ? 'opacity-100' : 'opacity-0'"
    >
      <SupaButton color="primary" size="sm" :aria-label="`Copy ${label}`" :test-id="`${testId}-copy`" @click="copy">
        {{ isCopied ? 'Copied' : 'Copy' }}
      </SupaButton>
    </div>
  </div>
</template>
