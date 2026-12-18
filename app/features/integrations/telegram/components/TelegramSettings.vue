<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { TELEGRAM_LEAD_OPTIONS } from '../constants'
import { useTelegramLink } from '../composables/telegram-link'

const { status, connectUrl, isLoading, isBusy, error, load, connect, setLeadMinutes, disconnect } = useTelegramLink()

const statusText = computed(() => {
  if (!status.value) return isLoading.value ? 'Loading...' : 'Could not load the status.'
  if (!status.value.linked) return 'Not connected. Connect a chat to get a message before each event.'
  if (!status.value.username) return 'Connected.'

  return `Connected as @${status.value.username}.`
})

onMounted(load)
</script>

<template>
  <div class="divide-y divide-border rounded-md border border-border">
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
        @click="disconnect"
      >
        Disconnect
      </SupaButton>

      <SupaButton
        v-else
        color="primary"
        size="sm"
        :disabled="!status || isBusy"
        test-id="telegram-connect"
        @click="connect"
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

    <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
      <div class="min-w-0">
        <p class="text-sm font-medium">Remind me</p>
        <p class="text-xs text-muted-foreground">How long before an event the message arrives.</p>
      </div>

      <SupaDropdown
        :model-value="String(status?.leadMinutes ?? 15)"
        :items="TELEGRAM_LEAD_OPTIONS"
        :disabled="!status || isBusy"
        menu-stretch
        test-id="telegram-lead"
        :ui="{ wrapper: 'w-full tablet:w-[280px] shrink-0' }"
        @update:model-value="(minutes) => setLeadMinutes(Number(minutes))"
      />
    </div>

    <p v-if="error" class="p-4 text-xs text-error" data-testid="telegram-error">{{ error }}</p>
  </div>
</template>
