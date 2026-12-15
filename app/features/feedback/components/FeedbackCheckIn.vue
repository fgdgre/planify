<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { trackClick, trackSection } from '@shared/lib/analytics'
import { CHECK_IN_ANSWERS } from '../constants/feedback'
import { useFeedbackCheckIn } from '../composables/feedback-check-in'

const { step, note, fieldError, sendError, sending, followUp, load, answer, submit, dismiss, keepPickedAnswer } =
  useFeedbackCheckIn()

const stepText = useTemplateRef<HTMLElement>('stepText')

watch(
  step,
  (now, before) => {
    if (now !== 'hidden' && before !== 'hidden') stepText.value?.focus()
  },
  { flush: 'post' },
)

onMounted(load)
onBeforeUnmount(keepPickedAnswer)
</script>

<template>
  <section
    v-if="step !== 'hidden'"
    class="flex flex-col gap-4 rounded-[14px] border border-black/10 bg-white p-4 tablet:p-5"
    data-testid="feedback-check-in"
    v-bind="trackSection('feedback_check_in')"
  >
    <div class="flex items-start justify-between gap-4">
      <div>
        <h2 class="text-base font-medium text-black">How is Planify working for you?</h2>
        <p v-if="step === 'question'" class="mt-1 text-sm text-black/50">One click is enough. We ask this rarely.</p>
        <p v-else-if="step === 'details'" ref="stepText" tabindex="-1" class="mt-1 text-sm text-black/50 outline-none">
          {{ followUp }}
        </p>
      </div>

      <button
        type="button"
        class="touch-hitbox shrink-0 rounded p-1 text-black/40 transition-colors hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
        aria-label="Close"
        :disabled="sending"
        data-testid="feedback-check-in-dismiss"
        @click="dismiss"
        v-bind="trackClick('feedback_check_in_dismiss')"
      >
        <SupaIcon name="lucide:x" :ui="{ icon: 'size-4' }" />
      </button>
    </div>

    <div v-if="step === 'question'" class="flex flex-wrap gap-2">
      <button
        v-for="option in CHECK_IN_ANSWERS"
        :key="option.rating"
        type="button"
        class="rounded-[10px] border border-black/10 px-4 py-2 text-sm font-medium text-black transition-colors hover:border-primary hover:bg-primary/10 pointer-coarse:min-h-11"
        :data-testid="`feedback-check-in-answer-${option.rating}`"
        @click="answer(option.rating)"
        v-bind="trackClick('feedback_check_in_answer')"
      >
        {{ option.label }}
      </button>
    </div>

    <div v-else-if="step === 'details'" class="flex flex-col gap-3">
      <SupaTextarea
        v-model="note"
        :label="followUp"
        placeholder="Optional"
        :error-message="fieldError"
        :disabled="sending"
        :ui="{ textarea: 'min-h-20', label: 'sr-only' }"
      />

      <SupaInlineAlert v-if="sendError" role="alert" color="error" icon="lucide:triangle-alert" :message="sendError" />

      <SupaButton
        color="primary"
        type="button"
        :loading="sending"
        test-id="feedback-check-in-send"
        class="self-start"
        @click="submit"
        v-bind="trackClick('feedback_check_in_send')"
      >
        Send
      </SupaButton>
    </div>

    <p v-else ref="stepText" tabindex="-1" class="text-sm text-black/60 outline-none" data-testid="feedback-check-in-thanks">
      Thank you, that helps.
    </p>
  </section>
</template>
