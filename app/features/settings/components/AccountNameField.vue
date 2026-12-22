<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GoogleAccount } from '@shared/types/google'
import { useAccountNames } from '../composables/account-names'
import { ACCOUNT_NAME_MAX_LENGTH } from '../constants/account-names'

const props = defineProps<{ account: GoogleAccount }>()

const { nameOf, save, loading } = useAccountNames()

const currentName = computed(() => nameOf(props.account))
const name = ref(currentName.value)
const isChanged = computed(() => name.value.trim() !== currentName.value)

const saveName = async () => {
  await save(props.account, name.value)
  name.value = currentName.value
}

watch(currentName, (value) => {
  name.value = value
})
</script>

<template>
  <form class="space-y-2" @submit.prevent="saveName">
    <SupaInput
      v-model="name"
      label="Name in Telegram messages"
      placeholder="Work"
      size="sm"
      :maxlength="ACCOUNT_NAME_MAX_LENGTH"
      :disabled="loading"
      :test-id="`account-name-${account.id}`"
      :ui="{ label: 'text-xs' }"
    />

    <SupaButton
      v-if="isChanged"
      type="submit"
      size="sm"
      :loading="loading"
      :test-id="`account-name-save-${account.id}`"
    >
      Save name
    </SupaButton>
  </form>
</template>
