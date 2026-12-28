<script setup lang="ts">
import { computed } from 'vue'
import type { BrowserLinkState, ConnectedBrowser } from '../types'

const props = defineProps<{
  state: BrowserLinkState
  others: ConnectedBrowser[]
  isBusy: boolean
  isTestSent: boolean
}>()

defineEmits<{ on: []; off: []; test: []; remove: [id: string] }>()

const TEXTS: Record<BrowserLinkState, string> = {
  loading: 'Loading...',
  failed: 'Could not load the status.',
  unsupported: 'This browser cannot show notifications from websites.',
  blocked: 'Blocked in this browser. Click the icon to the left of the address, allow notifications for Planify and turn it on again.',
  off: 'Off. Turn it on to get reminders and news here. Planify can be closed, but the browser has to run.',
  waiting: 'Waiting for your browser. The first time can take half a minute.',
  on: 'On. Planify can be closed, but the browser has to run.',
}

const text = computed(() =>
  props.isTestSent
    ? 'The test is on its way. If you do not see it, allow notifications for your browser in the settings of the computer.'
    : TEXTS[props.state],
)
</script>

<template>
  <div class="divide-y divide-border">
    <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
      <div class="min-w-0">
        <p class="text-sm font-medium">This browser</p>
        <p class="text-xs text-muted-foreground" aria-live="polite" data-testid="browser-status">{{ text }}</p>
      </div>

      <div v-if="state === 'on'" class="flex shrink-0 gap-2">
        <SupaButton outline size="sm" :disabled="isBusy" test-id="browser-test" @click="$emit('test')">Send a test</SupaButton>
        <SupaButton variant="transparent" size="sm" :disabled="isBusy" test-id="browser-off" @click="$emit('off')">Turn off</SupaButton>
      </div>

      <SupaButton
        v-else-if="state !== 'unsupported'"
        color="primary"
        size="sm"
        class="shrink-0"
        :disabled="isBusy || state === 'loading' || state === 'failed'"
        test-id="browser-on"
        @click="$emit('on')"
      >
        Turn on
      </SupaButton>
    </div>

    <div v-for="browser in others" :key="browser.id" class="flex items-center justify-between gap-4 px-4 py-3" data-testid="other-browser">
      <p class="min-w-0 truncate text-sm">{{ browser.label }}</p>
      <SupaButton variant="transparent" size="sm" :disabled="isBusy" :aria-label="`Remove ${browser.label}`" test-id="browser-remove" @click="$emit('remove', browser.id)">
        Remove
      </SupaButton>
    </div>
  </div>
</template>
