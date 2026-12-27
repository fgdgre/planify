<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useNotificationPreferences, type NotificationPreferenceKey } from '@entities/notification'
import { useUserStore } from '@entities/user'
import { TELEGRAM_MAX_REMINDERS, TelegramChannel, useTelegramLink } from '@features/integrations/telegram'

const OPTIONS: { key: NotificationPreferenceKey; label: string; hint: string }[] = [
  { key: 'event_created', label: 'New events', hint: 'Events added to your calendars, including ones you create.' },
  { key: 'event_invited', label: 'Invitations', hint: 'Google events organized by someone else.' },
  { key: 'event_moved', label: 'Moved events', hint: 'Google events that someone else moved to another time.' },
  { key: 'event_cancelled', label: 'Cancelled events', hint: 'Google events removed by their organizer.' },
  { key: 'event_deleted', label: 'Deleted events', hint: 'Events deleted in Planify.' },
  { key: 'account_connected', label: 'Account connected', hint: 'A Google account added to Planify.' },
  { key: 'account_disconnected', label: 'Account disconnected', hint: 'A Google account removed from Planify.' },
  { key: 'account_reconnect', label: 'Broken connections', hint: 'A Google account Planify can no longer read.' },
  { key: 'preferences_updated', label: 'Settings changed', hint: 'Colors and other preferences saved.' },
]

const { user } = storeToRefs(useUserStore())
const { switches, loading, error, load, setSwitch } = useNotificationPreferences()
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
  toggleNotification,
  disconnect,
} = useTelegramLink()

const changes = computed(() =>
  OPTIONS.map((option) => ({
    ...option,
    isOn: switches.value[option.key],
    telegram: notificationOptions.value.find(({ value }) => value === option.key),
  })),
)

const toggle = (key: NotificationPreferenceKey, value: boolean) => {
  if (user.value) setSwitch(user.value.id, key, value)
}

watch(() => user.value?.id, (id) => id && load(id), { immediate: true })
onMounted(loadTelegram)
</script>

<template>
  <div class="space-y-8">
    <div class="space-y-4">
      <div>
        <h3 class="text-base font-medium">What you hear about</h3>
        <p class="mt-1 text-sm text-muted-foreground">
          Choose the reminders and the news. They are sent to the channels connected below.
        </p>
      </div>

      <SupaInlineAlert v-if="error" color="error" icon="lucide:triangle-alert" :message="error" />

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

        <div class="p-4">
          <p class="text-sm font-medium">Tell me about changes</p>
          <p class="text-xs text-muted-foreground">
            The switch shows a change on the Notifications page. Tick a channel to get it there too. Your own actions always stay in the Log.
          </p>
        </div>

        <div
          v-for="change in changes"
          :key="change.key"
          class="flex items-center justify-between gap-4 p-4"
          :data-testid="`notification-${change.key}`"
        >
          <div class="min-w-0">
            <p class="text-sm font-medium">{{ change.label }}</p>
            <p class="text-xs text-muted-foreground">{{ change.hint }}</p>
          </div>

          <div class="flex shrink-0 items-center gap-4">
            <SupaCheckbox
              v-if="change.telegram"
              :model-value="change.telegram.checked && change.isOn"
              label="Telegram"
              :disabled="change.telegram.disabled || !change.isOn"
              size="sm"
              :test-id="`telegram-notification-${change.key}`"
              @update:model-value="toggleNotification(change.key)"
            />

            <SupaSwitch
              :model-value="change.isOn"
              :disabled="loading"
              color="primary"
              :aria-label="change.label"
              @update:model-value="(value) => toggle(change.key, Boolean(value))"
            />
          </div>
        </div>
      </div>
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
