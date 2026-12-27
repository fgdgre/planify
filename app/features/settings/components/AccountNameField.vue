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
  <form class="flex items-end gap-2" @submit.prevent="saveName">
    <SupaInput
      v-model="name"
      label="Name in Planify"
      placeholder="Work"
      size="sm"
      :maxlength="ACCOUNT_NAME_MAX_LENGTH"
      :disabled="loading"
      :test-id="`account-name-${account.id}`"
      :ui="{ wrapper: 'min-w-0 flex-1', label: 'text-xs font-normal text-placeholder' }"
    />

    <SupaButton
      v-if="isChanged"
      type="submit"
      size="sm"
      :loading="loading"
      :ui="{ button: 'shrink-0 px-3' }"
      aria-label="Save name"
      :test-id="`account-name-save-${account.id}`"
    >
      Save
    </SupaButton>
  </form>
</template>
