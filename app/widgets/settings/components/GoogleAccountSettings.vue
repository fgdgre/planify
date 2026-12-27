<script setup lang="ts">
import { computed, ref } from 'vue'
import { trackClick } from '@shared/lib/analytics'
import type { GoogleAccount } from '@shared/types/google'
import { ACCOUNT_COLORS } from '@entities/calendar'
import { useSettingsStore } from '@features/settings'
import GoogleAccountCard from './GoogleAccountCard.vue'

const MAX_ACCOUNTS = 3

const props = defineProps<{
  accounts: GoogleAccount[]
  status: 'loading' | 'ready' | 'failed'
  isBusy: boolean
  isConnecting: boolean
}>()

const emit = defineEmits<{ connect: []; disconnect: [accountId: string] }>()

const settingsStore = useSettingsStore()

const colorOf = (account: GoogleAccount, index: number) =>
  (settingsStore.preferences?.eventsColors[account.id] ?? ACCOUNT_COLORS[index % ACCOUNT_COLORS.length])?.lightColors.main

const columns = computed(() => {
  if (props.accounts.length === 2) return '@md:grid-cols-2'
  if (props.accounts.length > 2) return '@min-[640px]:grid-cols-3'
  return ''
})

const accountToDisconnect = ref<GoogleAccount | null>(null)

const confirmDisconnect = () => {
  if (accountToDisconnect.value) emit('disconnect', accountToDisconnect.value.id)
  accountToDisconnect.value = null
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-4 tablet:flex-row tablet:items-start tablet:justify-between">
      <div>
        <h3 class="text-base font-medium">Google Calendar</h3>
        <p class="mt-1 text-sm text-muted-foreground">
          Planify reads your events and never changes anything in Google.
        </p>
      </div>

      <SupaButton
        v-if="status === 'ready' && accounts.length < MAX_ACCOUNTS"
        color="primary"
        :loading="isConnecting"
        :ui="{ button: 'shrink-0' }"
        test-id="google-connect"
        @click="$emit('connect')"
        v-bind="trackClick('settings_connect_google')"
      >
        Connect Google account
      </SupaButton>
    </div>

    <div v-if="status === 'loading'" aria-label="Loading Google accounts">
      <SupaSkeleton class="h-[200px] w-full rounded-md" />
    </div>

    <SupaInlineAlert
      v-else-if="status === 'failed'"
      color="error"
      icon="lucide:triangle-alert"
      message="Could not load your Google accounts. Reload the page to try again."
    />

    <p
      v-else-if="!accounts.length"
      class="rounded-md border border-dashed border-border p-8 text-center text-sm text-placeholder"
      data-testid="google-accounts-empty"
    >
      No connected Google accounts yet.
    </p>

    <div v-else class="@container">
      <div class="grid gap-4" :class="columns">
        <GoogleAccountCard
          v-for="(account, index) in accounts"
          :key="account.id"
          :account="account"
          :color="colorOf(account, index)"
          :is-busy="isBusy"
          :is-connecting="isConnecting"
          @reconnect="$emit('connect')"
          @disconnect="accountToDisconnect = account"
        />
      </div>
    </div>

    <p v-if="accounts.length >= MAX_ACCOUNTS" class="text-xs text-placeholder" data-testid="google-accounts-maximum">
      Three accounts is the maximum. Disconnect one to connect another.
    </p>

    <SupaModal
      v-if="accountToDisconnect"
      title="Disconnect this Google account?"
      role="alertdialog"
      aria-label="Disconnect this Google account?"
      data-testid="google-disconnect-dialog"
      :ui="{ wrapper: 'max-w-[440px]', actions: 'flex-wrap gap-y-2' }"
      @close="accountToDisconnect = null"
    >
      <p class="py-2 text-sm">
        The events of <span class="font-medium break-words">{{ accountToDisconnect.email }}</span> will leave Planify. Your notes stay, and nothing changes in Google.
      </p>

      <template #actions>
        <SupaButton variant="transparent" test-id="google-disconnect-cancel" @click="accountToDisconnect = null">
          Cancel
        </SupaButton>
        <SupaButton
          color="error"
          test-id="google-disconnect-confirm"
          @click="confirmDisconnect"
          v-bind="trackClick('settings_disconnect_google')"
        >
          Disconnect
        </SupaButton>
      </template>
    </SupaModal>
  </div>
</template>
