<script setup lang="ts">
import AppNotificationsPage from '../app/notifications.vue'

definePageMeta({
  layout: 'app',
  title: 'Notifications',
  middleware: ['google-calendar-events'],
})
</script>

<template>
  <AppNotificationsPage />
</template>
