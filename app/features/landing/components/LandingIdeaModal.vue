<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue'
import { trackClick } from '@shared/lib/analytics'
import { useVisitorIdea } from '../composables/useVisitorIdea'

const emit = defineEmits<{ close: [] }>()

const { message, fieldError, sendError, sending, sent, send } = useVisitorIdea()

const thanks = useTemplateRef<HTMLElement>('thanks')

watch(sent, async () => {
  await nextTick()
  thanks.value?.focus()
})
</script>

<template>
  <SupaModal
    title="Share an idea"
    scrollable-content
    role="dialog"
    aria-modal="true"
    aria-label="Share an idea"
    :ui="{ wrapper: 'z-[70] max-w-[480px]', backdrop: 'z-[60]' }"
    @close="emit('close')"
    @keydown.esc="emit('close')"
  >
    <div v-if="sent" ref="thanks" tabindex="-1" class="text-sm outline-none">
      <p class="font-medium text-foreground">Thank you. Your idea is with us.</p>
      <p class="mt-1">We read every one ourselves.</p>
    </div>

    <div v-else class="flex flex-col gap-3 text-sm">
      <p>What is missing, or what would you change? You don't need an account.</p>
      <SupaTextarea
        v-model="message"
        label="Your idea"
        auto-focus
        :error-message="fieldError"
        :disabled="sending"
        :ui="{ textarea: 'min-h-28', label: 'sr-only' }"
      />
      <SupaInlineAlert v-if="sendError" role="alert" color="error" icon="lucide:triangle-alert" :message="sendError" />
      <p class="text-xs">We store only this text and the time, so we can't write back.</p>
    </div>

    <template #actions>
      <SupaButton v-if="sent" outline test-id="idea-close" @click="emit('close')">Close</SupaButton>
      <template v-else>
        <SupaButton variant="transparent" test-id="idea-cancel" @click="emit('close')">Cancel</SupaButton>
        <SupaButton color="primary" :loading="sending" test-id="idea-send" @click="send" v-bind="trackClick('idea_send')">Send</SupaButton>
      </template>
    </template>
  </SupaModal>
</template>
