<script setup lang="ts">
import { onMounted } from 'vue'
import { ASSISTANT_ACCESS } from '../constants'
import { useAssistantConsent } from '../composables/assistant-consent'

const props = defineProps<{
  authorizationId: unknown
}>()

const { request, isBusy, error, load, allow, deny } = useAssistantConsent(props.authorizationId)

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <div v-if="error" data-testid="consent-error">
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="error" />
    </div>

    <template v-if="request">
      <div>
        <h1 class="break-words text-2xl font-semibold">Allow {{ request.assistant }} to read your Planify?</h1>
        <p class="mt-2 break-words text-sm text-muted-foreground">You are signed in as {{ request.email }}.</p>
      </div>

      <div class="divide-y divide-border rounded-md border border-border">
        <div class="p-4">
          <p class="text-sm font-medium">It will be able to read</p>
          <ul class="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li v-for="item in ASSISTANT_ACCESS" :key="item">{{ item }}</li>
          </ul>
        </div>

        <div class="p-4">
          <p class="text-sm text-muted-foreground">
            It cannot change or delete anything unless you allow that later in Settings. You can disconnect it there at any time.
          </p>
        </div>

        <div class="p-4">
          <p class="text-sm font-medium">Your data will go to</p>
          <p class="mt-1 break-all text-sm text-muted-foreground" data-testid="consent-address">{{ request.returnsTo }}</p>
        </div>
      </div>

      <div v-if="!request.isKnownAddress" data-testid="consent-warning">
        <SupaInlineAlert
          color="error"
          icon="lucide:triangle-alert"
          :message="`Planify does not know ${request.returnsTo}. Any app can choose its own name, so allow this only if you started it yourself and trust this address.`"
        />
      </div>

      <div class="flex flex-col gap-3 tablet:flex-row">
        <SupaButton stretch="width" outline :disabled="isBusy" test-id="consent-deny" @click="deny">Deny</SupaButton>
        <SupaButton stretch="width" color="primary" :disabled="isBusy" test-id="consent-allow" @click="allow">Allow</SupaButton>
      </div>
    </template>

    <div v-else-if="!error" class="flex justify-center" data-testid="consent-loading">
      <SupaSpinner />
    </div>
  </div>
</template>
