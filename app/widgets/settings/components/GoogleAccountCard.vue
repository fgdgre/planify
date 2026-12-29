<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { trackClick } from '@shared/lib/analytics'
import type { GoogleAccount } from '@shared/types/google'
import { AccountNameField, DefaultPriorityField, useAccountNames } from '@features/settings'

const props = defineProps<{
  account: GoogleAccount
  color?: string
  isBusy: boolean
  isConnecting: boolean
}>()

defineEmits<{ reconnect: []; disconnect: [] }>()

const { nameOf } = useAccountNames()

const name = computed(() => nameOf(props.account) || props.account.email)
const initial = computed(() => name.value.charAt(0).toUpperCase())

const isPictureBroken = ref(false)
watch(() => props.account.picture_url, () => {
  isPictureBroken.value = false
})
</script>

<template>
  <article class="flex min-w-0 flex-col gap-4 rounded-md border border-border p-4" :data-testid="`google-account-${account.id}`">
    <div class="flex items-center gap-3">
      <div class="relative shrink-0">
        <img
          v-if="account.picture_url && !isPictureBroken"
          :src="account.picture_url"
          alt=""
          referrerpolicy="no-referrer"
          class="size-10 rounded-full object-cover"
          @error="isPictureBroken = true"
        />
        <span
          v-else
          class="flex size-10 items-center justify-center rounded-full bg-primary-soft text-sm font-medium text-primary-deep"
          aria-hidden="true"
          data-testid="google-account-initial"
        >
          {{ initial }}
        </span>
        <span
          class="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-background"
          :style="{ backgroundColor: color }"
          data-testid="google-account-color"
        />
      </div>

      <div class="min-w-0">
        <p class="truncate text-sm font-medium" :title="name">{{ name }}</p>
        <p class="truncate text-xs text-placeholder" :title="account.email">{{ account.email }}</p>
      </div>
    </div>

    <AccountNameField :account="account" />

    <DefaultPriorityField :source-id="account.id" label="Priority of its events" />

    <p v-if="account.reconnect_needed_at" class="flex items-start gap-1.5 text-xs text-error">
      <SupaIcon name="lucide:triangle-alert" :ui="{ icon: 'size-4 shrink-0' }" />
      Planify can no longer read this calendar. Connect it again to keep it up to date.
    </p>
    <p v-else class="flex items-center gap-1.5 text-xs text-placeholder">
      <SupaIcon name="lucide:circle-check" :ui="{ icon: 'size-4 shrink-0 text-badge-green' }" />
      Connected
    </p>

    <div class="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
      <SupaButton
        v-if="account.reconnect_needed_at"
        color="primary"
        size="sm"
        :loading="isConnecting"
        :ui="{ button: 'px-3' }"
        :test-id="`google-reconnect-${account.id}`"
        @click="$emit('reconnect')"
        v-bind="trackClick('settings_reconnect_google')"
      >
        Reconnect
      </SupaButton>
      <SupaButton
        variant="transparent"
        size="sm"
        :disabled="isBusy"
        :ui="{ button: 'ml-auto px-0' }"
        :test-id="`google-disconnect-${account.id}`"
        @click="$emit('disconnect')"
      >
        Disconnect
      </SupaButton>
    </div>
  </article>
</template>
