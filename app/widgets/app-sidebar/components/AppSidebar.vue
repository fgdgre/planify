<script lang="ts" setup>
import { trackClick, trackSection } from '@shared/lib/analytics'
import { tv } from 'tailwind-variants'
import { AppSidebarContent, useAppSidebar } from "@entities/sidebar";
import logo from '@assets/images/logo.svg'
import { sidebarVariants } from '@shared/ui/sidebar'
import { useLogout } from "@features/auth";
import { feedbackSectionHash, scrollToFeedbackSection } from "@features/feedback";
import { resolveAppPath } from "@shared/api/demo";
import { useUserStore } from "@entities/user";
import { useNotificationsStore } from "@entities/notification";
import { ROUTES } from "@shared/constants/routes";
import { MOBILE_MEDIA_QUERY } from '@shared/constants/breakpoints'
import AppSidebarCalendars from "./AppSidebarCalendars.vue";

const sidebarStore = useAppSidebar()
const { isSidebarCollapsed: isDesktopCollapsed, isMobileMenuOpen, sections } = storeToRefs(sidebarStore)

const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY)
const isSidebarCollapsed = computed(() => !isMobile.value && isDesktopCollapsed.value)

const { unreadCount } = storeToRefs(useNotificationsStore())

const sectionsWithBadges = computed(() =>
  sections.value.map((section) =>
    section.link === ROUTES.NOTIFICATIONS ? { ...section, badge: unreadCount.value } : section
  )
)

const userStore = useUserStore()
const { user } = storeToRefs(userStore)

const userInfo = computed(() => {
  const meta = user.value?.user_metadata
  const firstName = meta?.first_name?.trim() ?? ''
  const lastName = meta?.last_name?.trim() ?? ''
  const fullName = [firstName, lastName].filter(Boolean).join(' ')
  const email = user.value?.email ?? meta?.email ?? ''

  return {
    name: fullName || email || 'Unknown user',
    email,
  }
})

defineEmits<{
  toggleCollapsed: []
  toggleSection: [{ name: string; value: boolean }]
  linkClicked: []
  logout: []
}>()

const { loading: logoutLoading, logout } = useLogout()

const openFeedback = async () => {
  sidebarStore.closeMobileMenu()
  await navigateTo({ path: resolveAppPath(ROUTES.SETTINGS), hash: feedbackSectionHash })
  scrollToFeedbackSection()
}

const showOnHover = computed(() => !isMobile.value)

const route = useRoute()
watch(() => route.path, () => sidebarStore.closeMobileMenu())
watch(isMobile, (mobile) => {
  if (!mobile) sidebarStore.closeMobileMenu()
})

const isSidebarHovered = ref(false)

const setHover = (value: boolean) => {
  if (isSidebarHovered.value === value) return

  isSidebarHovered.value = value
}

const sidebarWrapper = computed(() => tv({ extend: sidebarVariants.wrapper }))

const sidebarMainContent = computed(() => tv({ extend: sidebarVariants.mainContent }))

const sidebarTitle = computed(() => tv({ extend: sidebarVariants.title }))

const sidebarFooterWrapper = computed(() =>
  tv({
    base: 'flex items-center w-full p-4 pr-2 gap-x-2 text-sidebar-foreground overflow-hidden transition-all',
    variants: {
      open: {
        true: 'px-2',
        false: '',
      },
    },
  })
)
</script>


<template>
  <Transition name="backdrop">
    <div
      v-if="isMobile && isMobileMenuOpen"
      class="fixed inset-0 z-20 bg-black/40"
      data-testid="mobile-menu-backdrop"
      @click="sidebarStore.closeMobileMenu()"
    />
  </Transition>
  <aside
    v-bind="trackSection('sidebar')"
    :class="[
      sidebarWrapper({
        theme: 'black',
        class: [
          'sidebar overflow-hidden',
          isMobile
            ? ['w-[var(--sidebar-full-width)] max-w-[85vw]', isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full']
            : 'w-[var(--sidebar-width)]',
          showOnHover && 'hover:w-[var(--sidebar-full-width)]',
        ],
      }),
    ]"
    @mouseenter="setHover(true)"
    @mouseleave="setHover(false)"
    data-testid="supa-app-sidebar"
  >
    <div
      :class="[
        sidebarTitle({
          open: isSidebarCollapsed && (!isSidebarHovered || !showOnHover),
          class: 'pl-2 overflow-hidden border-b border-white/10',
        }),
      ]"
    >
      <div class="mr-2">
        <div class="rounded-md size-[33px] grid place-content-center">
          <SupaLogo class="size-[34px] shrink-0 rounded-md" />
        </div>
      </div>

      <div class="flex items-center justify-between w-full">
        <p class="font-medium text-white">Planify</p>
      </div>
    </div>
    <div :class="[sidebarMainContent({ noPadding: true, class: 'flex flex-col justify-between' })]">
      <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <AppSidebarContent
          :sections="sectionsWithBadges"
          :collapse-sections="isSidebarCollapsed && (!isSidebarHovered || !showOnHover)"
          @link-click="sidebarStore.closeMobileMenu(); $emit('linkClicked')"
          @toggle-section="(e) => $emit('toggleSection', e)"
        />
        <AppSidebarCalendars :collapsed="isSidebarCollapsed && (!isSidebarHovered || !showOnHover)" />
      </div>
    </div>
    <footer :class="[sidebarFooterWrapper({ open: isSidebarCollapsed && (!isSidebarHovered || !showOnHover) })]">
      <SupaIcon :ui="{ icon: 'size-[33px] shrink-0' }" name="mingcute:user-4-fill" />
      <!-- :class="[isSidebarCollapsed && !isSidebarHovered && 'w-[32px]']" -->

      <div class="overflow-hidden w-full">
        <p class="font-semibold text-[12px] truncate">{{ userInfo?.name }}</p>
        <p class="text-[12px] text-sidebar-foreground/70 truncate">{{ userInfo?.email }}</p>
      </div>

      <SupaButton
        icon="lucide:message-square-text"
        stretch="height"
        variant="transparent"
        test-id="sidebar-feedback"
        title="Send feedback"
        aria-label="Send feedback"
        :ui="{ button: 'text-sidebar-foreground/70 p-0 shrink-0', icon: 'size-5' }"
        @click="openFeedback"
        v-bind="trackClick('sidebar_feedback')"
      />

      <SupaButton
        icon="material-symbols:logout"
        stretch="height"
        :loading="logoutLoading"
        variant="transparent"

        test-id="logout-button"
        :ui="{ button: 'col-start-3 row-span-2 text-sidebar-foreground/70 p-0 shrink-0', icon: 'size-5' }"
        @click="logout"
        v-bind="trackClick('sidebar_logout')"
      />
    </footer>
  </aside>
</template>

<style scoped>
.backdrop-enter-active,
.backdrop-leave-active {
  transition: opacity 0.2s ease;
}

.backdrop-enter-from,
.backdrop-leave-to {
  opacity: 0;
}

.v-enter-active,
.v-leave-active {
  transition: all 0.1s ease;
}
</style>
