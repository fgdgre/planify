<script setup lang="ts">
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { useRecentNotifications } from '../composables/useRecentNotifications'

const { changes, loading, error, unreadCount, load, open, read, readAll } = useRecentNotifications()

const listRef = useTemplateRef('listRef')
useTourTarget('recentNotifications', listRef)

const TONES = { info: 'text-primary-deep', gone: 'text-red-700', new: 'text-emerald-700' }

await load()
</script>

<template>
  <section id="changes" ref="listRef" class="scroll-mt-4" data-testid="dashboard-notifications">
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
      <li v-for="change in changes" :key="change.id" class="flex items-start gap-1 border-t border-black/8" data-testid="home-change">
        <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-2.5 text-left" @click="open(change.id)">
          <SupaIcon :name="change.icon" :ui="{ icon: `mt-0.5 size-[18px] shrink-0 ${TONES[change.tone]}` }" />
          <span class="min-w-0">
            <span class="block text-[15px] leading-5 wrap-anywhere text-black" :class="change.isUnread && 'font-medium'">
              <component :is="change.isGone ? 's' : 'span'">{{ change.title }}</component>
              <template v-if="change.action">{{ ' ' }}<span class="font-normal text-black/60">{{ change.action }}</span></template>
            </span>
            <span class="block text-sm leading-5 text-black/60">
              <template v-if="change.before"><s>{{ change.before }}</s>{{ ' ' }}</template>
              <template v-if="change.when">{{ change.when }}, </template>{{ change.ago }}
            </span>
          </span>
        </button>
        <button
          v-if="change.isUnread"
          type="button"
          class="mt-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-primary-deep hover:bg-primary-soft pointer-coarse:size-11 pointer-coarse:mt-0"
          :aria-label="`Mark as read: ${change.title}`"
          title="Mark as read"
          @click="read(change.id)"
        >
          <span class="size-2 rounded-full bg-primary-deep" />
        </button>
      </li>
    </ul>

    <NuxtLink class="mt-1 inline-block py-2 text-sm text-primary-deep hover:underline" :to="resolveAppPath(ROUTES.NOTIFICATIONS)">
      All notifications
    </NuxtLink>
  </section>
</template>
