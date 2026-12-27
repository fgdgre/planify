<script setup lang="ts">
import { resolveAppPath } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import ChangeRow from './ChangeRow.vue'
import { useRecentNotifications } from '../composables/useRecentNotifications'

const { changes, loading, error, unreadCount, load, open, read, readAll } = useRecentNotifications()

await load()
</script>

<template>
  <section id="changes" class="scroll-mt-4" data-testid="dashboard-notifications">
    <div class="flex min-h-8 items-center justify-between gap-3 pb-2">
      <h2 class="text-sm font-medium text-black/60">
        What changed
        <span v-if="unreadCount > 0" class="text-primary-deep" data-testid="dashboard-notifications-unread">{{ unreadCount }} new</span>
      </h2>
      <button v-if="unreadCount > 0" type="button" class="cursor-pointer text-sm text-primary-deep hover:underline" data-testid="home-read-all" @click="readAll">
        Mark all read
      </button>
    </div>

    <slot />

    <div v-if="loading && !changes.length" class="flex flex-col gap-2">
      <SupaSkeleton v-for="n in 3" :key="n" class="h-14 rounded-lg" />
    </div>

    <div v-else-if="error" class="flex items-center justify-between gap-3 border-t border-black/8 py-3">
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="`Couldn't load notifications: ${error}`" />
      <SupaButton variant="transparent" icon="lucide:rotate-ccw" @click="load">Retry</SupaButton>
    </div>

    <p v-else-if="!changes.length" class="border-t border-black/8 py-3 text-sm text-black/60">
      Nothing changed yet. New, moved and cancelled meetings of all your accounts show up here.
    </p>

    <ul v-else>
      <li v-for="change in changes" :key="change.id" data-testid="home-change">
        <ChangeRow :change="change" @open="open(change.id)" @read="read(change.id)" />
      </li>
    </ul>

    <NuxtLink class="mt-1 inline-block py-2 text-sm text-primary-deep hover:underline" :to="resolveAppPath(ROUTES.NOTIFICATIONS)">
      All notifications
    </NuxtLink>
  </section>
</template>
