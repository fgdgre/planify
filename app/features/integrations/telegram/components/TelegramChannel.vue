<script setup lang="ts">
import { computed } from 'vue'
import type { TelegramLinkStatus } from '../types'

const props = defineProps<{
  status: TelegramLinkStatus | null
  connectUrl: string | null
  isLoading: boolean
  isBusy: boolean
}>()

defineEmits<{ connect: []; disconnect: [] }>()

const statusText = computed(() => {
  if (!props.status) return props.isLoading ? 'Loading...' : 'Could not load the status.'
  if (!props.status.linked) return 'Not connected. Connect a chat to get reminders and news about your events.'
  if (!props.status.username) return 'Connected.'

  return `Connected as @${props.status.username}.`
})
</script>

<template>
  <div class="divide-y divide-border">
    <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
      <div class="min-w-0">
        <p class="text-sm font-medium">Telegram</p>
        <p class="text-xs text-muted-foreground" data-testid="telegram-status">{{ statusText }}</p>
      </div>

      <SupaButton
        v-if="status?.linked"
        variant="transparent"
        size="sm"
        :disabled="isBusy"
        test-id="telegram-disconnect"
        @click="$emit('disconnect')"
      >
        Disconnect
      </SupaButton>

      <SupaButton
        v-else
        color="primary"
        size="sm"
        :disabled="!status || isBusy"
        test-id="telegram-connect"
        @click="$emit('connect')"
      >
        Connect Telegram
      </SupaButton>
    </div>

    <div
      v-if="connectUrl"
      class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4"
    >
      <p class="text-xs text-muted-foreground">
        Open the bot and press Start. The link works for 15 minutes and only once.
      </p>

      <a
        :href="connectUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
        data-testid="telegram-open"
      >
        Open Telegram
      </a>
    </div>
  </div>
</template>
