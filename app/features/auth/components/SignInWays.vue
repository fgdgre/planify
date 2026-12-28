<script setup lang="ts">
import { ref } from 'vue'
import type { UserIdentity } from '@supabase/supabase-js'
import { useSignInWays } from '../composables/sign-in-ways'

const { ways, loading, error, remove } = useSignInWays()

const toRemove = ref<{ identity: UserIdentity; email: string } | null>(null)

const confirmRemove = async () => {
  const picked = toRemove.value
  toRemove.value = null
  if (picked) await remove(picked.identity)
}
</script>

<template>
  <div class="space-y-3">
    <SupaInlineAlert v-if="error" role="alert" color="error" icon="lucide:triangle-alert" :message="error" />

    <ul class="divide-y divide-border rounded-md border border-border" data-testid="sign-in-ways">
      <li v-for="way in ways" :key="way.identity.identity_id" class="flex items-center justify-between gap-4 p-4">
        <div class="min-w-0">
          <p class="text-sm font-medium">{{ way.label }}</p>
          <p class="truncate text-xs text-muted-foreground">{{ way.email }}</p>
          <p v-if="way.isBound" class="mt-1 text-xs text-muted-foreground">
            It has the address of your account, so it can always sign in. Change the email first to remove it.
          </p>
        </div>

        <SupaButton
          v-if="way.canRemove"
          variant="transparent"
          size="sm"
          :loading="loading"
          :ui="{ button: 'shrink-0' }"
          test-id="sign-in-remove"
          @click="toRemove = way"
        >
          Remove
        </SupaButton>
      </li>
    </ul>

    <SupaModal
      v-if="toRemove"
      title="Remove this Google account?"
      role="alertdialog"
      aria-label="Remove this Google account?"
      :ui="{ wrapper: 'max-w-[440px]', actions: 'flex-wrap gap-y-2' }"
      @close="toRemove = null"
    >
      <div class="space-y-2 py-2 text-sm">
        <p>
          <span class="font-medium break-words">{{ toRemove.email }}</span> will no longer open this Planify account, and your other devices are signed out. Calendars connected to Planify stay.
        </p>
        <p>
          After that you sign in with your email and password. If you do not know your password, set one with "Forgot password" on the sign-in page before you remove this.
        </p>
      </div>

      <template #actions>
        <SupaButton variant="transparent" test-id="sign-in-remove-cancel" @click="toRemove = null">Cancel</SupaButton>
        <SupaButton color="error" test-id="sign-in-remove-confirm" @click="confirmRemove">Remove</SupaButton>
      </template>
    </SupaModal>
  </div>
</template>
