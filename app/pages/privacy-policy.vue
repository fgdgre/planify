<script setup lang="ts">
import { useMarketingSeo } from '@shared/lib/seo'
import { ROUTES } from '@shared/constants/routes'

useMarketingSeo({
  title: 'Privacy Policy | Planify',
  description: 'How Planify uses Google Calendar data: what is stored, what is never shared, and how to have your data removed.',
  path: ROUTES.PRIVACY_POLICY,
})
</script>

<template>
  <main class="mx-auto max-w-3xl px-6 py-16">
    <h1 class="text-3xl font-bold">Privacy Policy</h1>

    <p class="mt-6">
      Planify uses Google Calendar data only to display, sync, and manage
      calendar events for the signed-in user.
    </p>

    <p class="mt-4">
      We store only the data necessary to provide the service, such as
      connected Google account metadata, selected calendars, and synced events.
    </p>

    <p class="mt-4">
      We do not sell user data or share Google Calendar data with third parties.
    </p>

    <p class="mt-4">
      If you want your data removed, contact:
      ddemin20052016@gmail.com
    </p>
  </main>
</template>
