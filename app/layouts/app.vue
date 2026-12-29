<script setup lang="ts">
import { trackClick } from '@shared/lib/analytics'
import { MOBILE_MEDIA_QUERY, NOTE_PAGE_MEDIA_QUERY } from '@shared/constants/breakpoints'
import { useAppSidebar } from "@entities/sidebar";
import { AppSidebar } from "@widgets/app-sidebar";
import { EventSidebar } from '@widgets/calendar'
import { NoteConflictModal, NoteSidebar } from '@features/notes'
import { useUnreadNotifications } from '@entities/notification'
import { useUserStore } from '@entities/user'
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { useToast } from '@shared/lib/toast'

const route = useRoute()

const layoutTitle = computed(() => route.meta.title)

const mainRef = useTemplateRef('mainRef')
useTourTarget('pageContent', mainRef)

const sidebarStore = useAppSidebar()
const { isSidebarCollapsed } = storeToRefs(sidebarStore)
const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)

const isWide = useMediaQuery(NOTE_PAGE_MEDIA_QUERY)
const showsNoteInPage = computed(() => isWide.value && route.path.replace(/\/$/, '') === resolveAppPath(ROUTES.NOTES).replace(/\/$/, ''))

const { user } = storeToRefs(useUserStore())
const unreadNotifications = useUnreadNotifications()
const { showToast } = useToast()

const greetWithUnread = (count: number | null) => {
  if (!count || route.path.replace(/\/$/, '') === resolveAppPath(ROUTES.HOME)) return
  showToast({
    title: count === 1 ? 'You have 1 new notification' : `You have ${count > 99 ? '99+' : count} new notifications`,
    description: 'Open Notifications to see what changed while you were away.',
    color: 'info',
    icon: 'lucide:bell',
    duration: 8000,
    showProgress: true,
  })
}

watch(
  () => user.value?.id,
  async (userId) => {
    if (!userId) return unreadNotifications.stop()
    greetWithUnread(await unreadNotifications.start(userId))
  },
  { immediate: true },
)

onBeforeUnmount(() => unreadNotifications.stop())
</script>

<template>
  <div
    class="layout"
    :class="[isSidebarCollapsed && 'layout--collapsed', isMobile && 'layout--mobile']"
  >
    <AppSidebar />
    <EventSidebar />
    <NoteSidebar v-if="!showsNoteInPage" />
    <NoteConflictModal />

    <main ref="mainRef" class="main pl-[var(--sidebar-width)]">
      <div class="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-3 tablet:px-4" data-testid="page-header">
        <div class="flex min-w-0 items-center gap-2">
          <SupaButton
            v-if="isMobile"
            icon="lucide:menu"
            variant="transparent"
            :ui="{ button: '-ml-1 shrink-0', icon: 'size-5' }"
            test-id="mobile-menu-button"
            aria-label="Open menu"
            @click="sidebarStore.openMobileMenu()"
            v-bind="trackClick('sidebar_toggle')"
          />
          <h1 class="truncate text-xl tablet:text-2xl font-medium">{{ layoutTitle }}</h1>
        </div>
        <div id="page-header-actions" class="flex shrink-0 items-center gap-2" />
      </div>
      <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <slot />
      </div>
    </main>
  </div>
</template>

<style>
.layout {
  --sidebar-full-width: 250px;
  --sidebar-icon-width: 50px;
  --sidebar-width: var(--sidebar-full-width);

  transition: transform 0.25s ease-in;
}

.layout--collapsed {
  --sidebar-width: var(--sidebar-icon-width);
}

.layout--mobile main {
  padding-left: 0;
}

.main {
  transition: padding 0.25s ease-in-out;
  will-change: transform, padding;
  display: flex;
  flex-direction: column;
  height: 100svh;
}

.sidebar {
  transition: inline-size 0.25s ease-in-out, transform 0.25s ease-in-out, translate 0.25s ease-in-out;
  will-change: transform, translate, inline-size;
}

.data-\[state\=open\]\:animate-slideDown[data-state='open'] {
  animation: slideDown 0.25s ease;
}

.data-\[state\=closed\]\:animate-slideUp[data-state='closed'] {
  animation: slideUp 0.25s ease;
}
</style>
