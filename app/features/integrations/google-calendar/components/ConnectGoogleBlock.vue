<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { useConnectGoogle } from '../composables/connect-google'

const { connect, isConnecting } = useConnectGoogle()
</script>

<template>
  <section
    class="flex flex-col gap-4 rounded-[14px] border border-primary/30 bg-primary-soft p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:p-5"
    data-testid="dashboard-connect-google-block"
  >
    <div class="flex items-start gap-3">
      <div class="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-white">
        <SupaIcon name="lucide:calendar-plus" :ui="{ icon: 'size-5 text-primary-deep' }" />
      </div>
      <div>
        <h2 class="text-base font-medium text-black">Connect Google Calendar</h2>
        <p class="mt-1 text-sm text-black/60">
          See the events of up to three Google accounts here. Planify only reads them and never changes anything in Google.
        </p>
      </div>
    </div>

    <SupaButton
      color="primary"
      :loading="isConnecting"
      :ui="{ button: 'shrink-0 rounded-[10px]' }"
      test-id="dashboard-connect-google"
      @click="connect"
      v-bind="trackClick('dashboard_connect_google')"
    >
      Connect Google account
    </SupaButton>
  </section>
</template>
