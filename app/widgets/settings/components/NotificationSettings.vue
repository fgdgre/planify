<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useNotificationPreferences } from '@entities/notification'
import type { NotificationPreferenceKey } from '@entities/notification'
import { useUserStore } from '@entities/user'
import { TELEGRAM_MAX_REMINDERS, TelegramChannel, useTelegramLink } from '@features/integrations/telegram'
import NotificationTypes from './NotificationTypes.vue'

const { user } = storeToRefs(useUserStore())
const { switches, loading, error, load, setSwitches } = useNotificationPreferences()
const {
  status,
  connectUrl,
  leadOptions,
  detailOptions,
  notificationOptions,
  isLoading: isTelegramLoading,
  isBusy: isTelegramBusy,
  error: telegramError,
  load: loadTelegram,
  connect,
  toggleLead,
  toggleDetail,
  setNotifications,
  disconnect,
} = useTelegramLink()

const setInApp = (keys: NotificationPreferenceKey[], isOn: boolean) => {
  if (user.value) setSwitches(user.value.id, Object.fromEntries(keys.map((key) => [key, isOn])))
}

watch(() => user.value?.id, (id) => id && load(id), { immediate: true })
onMounted(loadTelegram)
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-4">
      <div>
        <h3 class="text-base font-medium">Reminders</h3>
        <p class="mt-1 text-sm text-muted-foreground">Sent to the channels connected below.</p>
      </div>

      <div class="divide-y divide-border rounded-md border border-border">
        <div class="space-y-3 p-4">
          <div>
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

        <div class="space-y-3 p-4">
          <div>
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
      </div>
    </div>

    <div class="space-y-4">
      <div>
        <h3 class="text-base font-medium">Changes</h3>
        <p class="mt-1 text-sm text-muted-foreground">
          Choose where you hear about each change. Your own actions always stay in the Log.
        </p>
      </div>

      <SupaInlineAlert v-if="error" color="error" icon="lucide:triangle-alert" :message="error" />

      <NotificationTypes :switches="switches" :loading="loading" :telegram="notificationOptions" @app="setInApp" @telegram="setNotifications" />
    </div>

    <div class="space-y-4">
      <div>
        <h3 class="text-base font-medium">Notification channels</h3>
        <p class="mt-1 text-sm text-muted-foreground">Where Planify sends your reminders and news.</p>
      </div>

      <div v-if="telegramError" data-testid="telegram-error">
        <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="telegramError" />
      </div>

      <div class="rounded-md border border-border">
        <TelegramChannel
          :status="status"
          :connect-url="connectUrl"
          :is-loading="isTelegramLoading"
          :is-busy="isTelegramBusy"
          @connect="connect"
          @disconnect="disconnect"
        />
      </div>
    </div>
  </div>
</template>
