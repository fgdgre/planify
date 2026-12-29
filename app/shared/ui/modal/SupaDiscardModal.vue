<script setup lang="ts">
import { useDiscardQuestion } from '@shared/lib/unsaved'

const { isAsking, answer } = useDiscardQuestion()

onBeforeUnmount(() => answer(false))
</script>

<template>
  <SupaModal
    v-if="isAsking"
    title="Discard what you wrote?"
    role="alertdialog"
    aria-label="Discard what you wrote?"
    data-testid="discard-question"
    :ui="{ wrapper: 'max-w-[400px] z-[1101]', backdrop: 'z-[1100]', actions: 'flex-wrap gap-y-2' }"
    @close="answer(false)"
  >
    <p class="py-2 text-sm">Your changes are not saved yet and would be lost.</p>

    <template #actions>
      <SupaButton variant="transparent" test-id="discard-yes" @click="answer(true)">Discard</SupaButton>
      <SupaButton color="primary" test-id="discard-no" @click="answer(false)">Keep editing</SupaButton>
    </template>
  </SupaModal>
</template>
