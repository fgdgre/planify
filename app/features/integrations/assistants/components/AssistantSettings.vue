<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useConnectedAssistants } from '../composables/connected-assistants'

const { address, assistants, isLoading, isBusy, error, load, disconnect } = useConnectedAssistants()

const isCopied = ref(false)

const copyAddress = async () => {
  try {
    await navigator.clipboard.writeText(address)
    isCopied.value = true
  } catch {
    isCopied.value = false
  }
}

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <div v-if="error" data-testid="assistant-error">
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="error" />
    </div>

    <div class="divide-y divide-border rounded-md border border-border">
      <div class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4">
        <div class="min-w-0">
          <p class="text-sm font-medium">Server address</p>
          <p class="text-xs text-muted-foreground">
            Add it as a custom connector in your assistant, then sign in and allow access.
          </p>
          <p class="mt-2 break-all font-mono text-xs" data-testid="assistant-address">{{ address }}</p>
        </div>

        <SupaButton color="primary" size="sm" test-id="assistant-copy" @click="copyAddress">
          {{ isCopied ? 'Copied' : 'Copy' }}
        </SupaButton>
      </div>

      <div v-if="isLoading" class="p-4">
        <p class="text-xs text-muted-foreground">Loading...</p>
      </div>

      <div v-else-if="assistants && !assistants.length" class="p-4">
        <p class="text-xs text-muted-foreground">No connected assistants yet.</p>
      </div>

      <div
        v-for="assistant in assistants"
        :key="assistant.id"
        class="flex flex-col gap-3 p-4 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-4"
        :data-testid="`assistant-${assistant.id}`"
      >
        <div class="min-w-0">
          <p class="break-words text-sm font-medium">{{ assistant.name }}</p>
          <p class="text-xs text-muted-foreground">Connected on {{ formatDate(assistant.connectedAt) }}</p>
        </div>

        <SupaButton
          variant="transparent"
          size="sm"
          :disabled="isBusy"
          :test-id="`assistant-disconnect-${assistant.id}`"
          @click="disconnect(assistant.id)"
        >
          Disconnect
        </SupaButton>
      </div>
    </div>
  </div>
</template>
