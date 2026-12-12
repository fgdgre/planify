<script setup lang="ts">
import { useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

useMarketingSeo({
  title: 'Terms of Service | Planify',
  description: 'The terms for using Planify, the calendar that brings several Google accounts into one view.',
  path: ROUTES.TERMS_OF_SERVICE,
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-6 py-16">
    <h1 class="text-3xl font-bold">Terms of Service</h1>

    <p class="mt-6">
      By using Planify, you agree to use the application lawfully and only
      with Google accounts and calendar data you are authorized to access.
    </p>

    <p class="mt-4">
      The service is provided as-is and may change over time as the product evolves.
    </p>

    <p class="mt-4">
      Contact: ddemin20052016@gmail.com
    </p>
  </main>
</template>
