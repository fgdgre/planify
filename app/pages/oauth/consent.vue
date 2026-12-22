<script setup lang="ts">
import { AssistantConsent } from '@features/integrations/assistants'

definePageMeta({
  title: 'Allow access',
  layout: 'default',
})

const route = useRoute()
</script>

<template>
  <div class="flex min-h-full w-full items-center justify-center px-6 py-10">
    <div class="w-full max-w-[480px]">
      <div class="mb-8 flex items-center gap-2">
        <SupaLogo class="size-10" />
        <p class="text-[18px] font-medium">Planify</p>
      </div>

      <AssistantConsent :authorization-id="route.query.authorization_id" />
    </div>
  </div>
</template>
