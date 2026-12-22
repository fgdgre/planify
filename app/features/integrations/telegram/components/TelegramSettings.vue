<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { TELEGRAM_MAX_REMINDERS } from '../constants'
import { useTelegramLink } from '../composables/telegram-link'

const {
  status,
  connectUrl,
  leadOptions,
  detailOptions,
  notificationOptions,
  isLoading,
  isBusy,
  error,
  load,
  connect,
  toggleLead,
  toggleDetail,
  toggleNotification,
  disconnect,
} = useTelegramLink()

const statusText = computed(() => {
  if (!status.value) return isLoading.value ? 'Loading...' : 'Could not load the status.'
  if (!status.value.linked) return 'Not connected. Connect a chat to get reminders and news about your events.'
  if (!status.value.username) return 'Connected.'

  return `Connected as @${status.value.username}.`
})

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <div v-if="error" data-testid="telegram-error">
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="error" />
    </div>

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
          <p class="text-sm font-medium">Remind me before an event</p>
          <p class="text-xs text-muted-foreground">
            Pick up to {{ TELEGRAM_MAX_REMINDERS }} times. You get one message for each.
          </p>
        </div>

        <div class="flex flex-wrap gap-x-4 gap-y-2" data-testid="telegram-leads">
          <SupaCheckbox
            v-for="option in leadOptions"
            :key="option.minutes"
            :model-value="option.checked"
            :label="option.label"
            :disabled="option.disabled"
            size="sm"
            :test-id="`telegram-lead-${option.minutes}`"
            @update:model-value="toggleLead(option.minutes)"
          />
        </div>
      </div>

      <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
        <div class="min-w-0">
          <p class="text-sm font-medium">Show in messages</p>
          <p class="text-xs text-muted-foreground">
            The title and time are always there. /today and /tomorrow leave out the account.
          </p>
        </div>

        <div class="flex flex-wrap gap-x-4 gap-y-2" data-testid="telegram-details">
          <SupaCheckbox
            v-for="option in detailOptions"
            :key="option.value"
            :model-value="option.checked"
            :label="option.label"
            :disabled="option.disabled"
            size="sm"
            :test-id="`telegram-detail-${option.value}`"
            @update:model-value="toggleDetail(option.value)"
          />
        </div>
      </div>

      <div class="flex flex-col gap-3 p-4">
        <div class="min-w-0">
          <p class="text-sm font-medium">Tell me about changes</p>
          <p class="text-xs text-muted-foreground">
            The same news as on the Notifications page. A type that is off in the Notifications section below is not sent.
          </p>
        </div>

        <div class="flex flex-wrap gap-x-4 gap-y-2" data-testid="telegram-notifications">
          <SupaCheckbox
            v-for="option in notificationOptions"
            :key="option.value"
            :model-value="option.checked"
            :label="option.label"
            :disabled="option.disabled"
            size="sm"
            :test-id="`telegram-notification-${option.value}`"
            @update:model-value="toggleNotification(option.value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>
