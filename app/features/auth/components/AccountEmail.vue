<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useChangeEmail } from '../composables/change-email'

const { currentEmail, waitingFor, loading, error, load, save } = useChangeEmail()

const email = ref(currentEmail.value)
const isChanged = computed(() => email.value.trim().toLowerCase() !== currentEmail.value.toLowerCase())

const changeEmail = async () => {
  await save(email.value)
  if (!error.value) email.value = currentEmail.value
}

watch(currentEmail, (value) => {
  email.value = value
})
watch(email, () => {
  error.value = ''
})
onMounted(load)
</script>

<template>
  <div class="space-y-3 rounded-md border border-border p-4">
    <form class="flex items-end gap-2" novalidate @submit.prevent="changeEmail">
      <SupaInput
        v-model="email"
        label="Email"
        size="sm"
        inputmode="email"
        autocomplete="email"
        :disabled="loading"
        test-id="account-email"
        :ui="{ wrapper: 'min-w-0 flex-1', label: 'text-xs font-normal text-placeholder' }"
      />
      <SupaButton v-if="isChanged" type="submit" size="sm" :loading="loading" :ui="{ button: 'shrink-0 px-3' }" test-id="account-email-save">
        Change
      </SupaButton>
    </form>

    <SupaInlineAlert v-if="error" role="alert" color="error" icon="lucide:triangle-alert" :message="error" data-testid="account-email-error" />

    <p class="text-xs text-muted-foreground" aria-live="polite" data-testid="account-email-status">
      <template v-if="waitingFor">
        Almost done. We sent one email to {{ currentEmail }} and one to {{ waitingFor }}. Open the link in both, then the new address works.
      </template>
      <template v-else>
        Your events, notes and settings stay. If you sign in with Google, the old Google account can still sign in after the change.
      </template>
    </p>
  </div>
</template>
