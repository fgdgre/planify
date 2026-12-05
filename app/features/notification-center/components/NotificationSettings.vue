<script setup lang="ts">
import { useNotificationPreferences, type NotificationPreferenceKey } from '@entities/notification'
import { useUserStore } from '@entities/user'

const OPTIONS: { key: NotificationPreferenceKey; label: string; hint: string }[] = [
  { key: 'event_created', label: 'New events', hint: 'Events added to your calendars, including ones you create.' },
  { key: 'event_invited', label: 'Invitations', hint: 'Google events organized by someone else.' },
  { key: 'event_cancelled', label: 'Cancelled events', hint: 'Google events removed by their organizer.' },
  { key: 'event_deleted', label: 'Deleted events', hint: 'Events deleted in Planify.' },
  { key: 'account_connected', label: 'Account connected', hint: 'A Google account added to Planify.' },
  { key: 'account_disconnected', label: 'Account disconnected', hint: 'A Google account removed from Planify.' },
  { key: 'preferences_updated', label: 'Settings changed', hint: 'Colors and other preferences saved.' },
]

const { user } = storeToRefs(useUserStore())
const { switches, loading, error, load, setSwitch } = useNotificationPreferences()

const toggle = (key: NotificationPreferenceKey, value: boolean) => {
  if (user.value) setSwitch(user.value.id, key, value)
}

watch(() => user.value?.id, (id) => id && load(id), { immediate: true })
</script>

<template>
  <div class="space-y-3">
    <SupaInlineAlert v-if="error" color="error" icon="lucide:triangle-alert" :message="error" />

    <div class="divide-y divide-border rounded-md border border-border">
      <div
        v-for="option in OPTIONS"
        :key="option.key"
        class="flex items-center justify-between gap-4 p-4"
      >
        <div class="min-w-0">
          <p class="text-sm font-medium">{{ option.label }}</p>
          <p class="text-xs text-muted-foreground">{{ option.hint }}</p>
        </div>

        <SupaSwitch
          :model-value="switches[option.key]"
          :disabled="loading"
          color="primary"
          @update:model-value="(value) => toggle(option.key, Boolean(value))"
        />
      </div>
    </div>
  </div>
</template>
