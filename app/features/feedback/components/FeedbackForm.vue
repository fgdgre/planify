<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { trackClick } from '@shared/lib/analytics'
import { FEEDBACK_KIND_OPTIONS } from '../constants/feedback'
import { useFeedbackForm } from '../composables/feedback-form'

const {
  kind,
  message,
  mayContact,
  fieldError,
  sendError,
  sending,
  sent,
  placeholder,
  remaining,
  showsCounter,
  submit,
  writeAnother,
} = useFeedbackForm()

const root = useTemplateRef<HTMLElement>('root')
const thanks = useTemplateRef<HTMLElement>('thanks')

watch(
  sent,
  (isSent) => {
    if (isSent) thanks.value?.focus()
    else root.value?.querySelector('textarea')?.focus()
  },
  { flush: 'post' },
)
</script>

<template>
  <div ref="root" class="rounded-md border border-border p-4" data-testid="feedback-form">
    <div
      v-if="sent"
      ref="thanks"
      tabindex="-1"
      class="flex flex-col items-start gap-3 outline-none"
      data-testid="feedback-thanks"
    >
      <div>
        <p class="text-sm font-medium">Thank you. Your message is with us.</p>
        <p class="text-xs text-muted-foreground mt-1">We read every message ourselves.</p>
      </div>
      <SupaButton outline size="sm" test-id="feedback-again" @click="writeAnother">
        Send another
      </SupaButton>
    </div>

    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent>
      <SupaSegmented v-model="kind" :options="FEEDBACK_KIND_OPTIONS" test-id-prefix="feedback-kind" class="self-start" />

      <div class="flex flex-col gap-1">
        <SupaTextarea
          v-model="message"
          label="Your message"
          :placeholder="placeholder"
          :error-message="fieldError"
          :disabled="sending"
          :ui="{ textarea: 'min-h-28', label: 'sr-only' }"
        />
        <p
          v-if="showsCounter"
          class="text-xs self-end"
          :class="remaining < 0 ? 'text-error' : 'text-muted-foreground'"
          data-testid="feedback-counter"
        >
          {{ remaining.toLocaleString('en-US') }} characters left
        </p>
      </div>

      <SupaCheckbox v-model="mayContact" label="You may reply to me by email" size="sm" />

      <SupaInlineAlert v-if="sendError" role="alert" color="error" icon="lucide:triangle-alert" :message="sendError" />

      <SupaButton
        color="primary"
        type="button"
        :loading="sending"
        test-id="feedback-send"
        class="self-start"
        @click="submit"
        v-bind="trackClick('feedback_send')"
      >
        Send feedback
      </SupaButton>
    </form>
  </div>
</template>
