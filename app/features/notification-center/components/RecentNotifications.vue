<script setup lang="ts">
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { RECENT_NOTIFICATIONS_LIMIT, useRecentNotifications } from '../composables/useRecentNotifications'

const { toasts, loading, error, unreadCount, load, open } = useRecentNotifications()

const listRef = useTemplateRef('listRef')
useTourTarget('recentNotifications', listRef)

await load()
</script>

<template>
  <div ref="listRef" class="flex flex-col gap-4" data-testid="dashboard-notifications">
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <h2 class="text-2xl leading-8 tablet:text-3xl tablet:leading-9 font-medium text-black">
          Recent notifications
        </h2>
        <span
          v-if="unreadCount > 0"
          class="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary-deep"
          data-testid="dashboard-notifications-unread"
        >
          {{ unreadCount }} unread
        </span>
      </div>
      <NuxtLink class="text-sm text-primary underline underline-offset-2" :to="resolveAppPath(ROUTES.NOTIFICATIONS)">
        View all
      </NuxtLink>
    </div>

    <div v-if="loading && toasts.length === 0" class="flex flex-col gap-[10px]">
      <SupaSkeleton
        v-for="n in RECENT_NOTIFICATIONS_LIMIT"
        :key="`skeleton-${n}`"
        class="h-[96px] rounded-lg"
      />
    </div>

    <div
      v-else-if="error"
      class="flex items-center justify-between gap-4 rounded-[14px] border border-black/10 bg-white p-4"
    >
      <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="`Couldn't load notifications: ${error}`" />
      <SupaButton variant="transparent" icon="lucide:rotate-ccw" @click="load">
        Retry
      </SupaButton>
    </div>

    <div
      v-else-if="toasts.length === 0"
      class="p-8 border border-dashed border-black/10 rounded-[14px] text-center text-sm text-black/45"
    >
      No notifications yet. New, changed and cancelled events from your calendars show up here.
    </div>

    <SupaToastsGroup
      v-else
      :toasts="toasts"
      static-position
      @toast-click="open"
    />
  </div>
</template>
