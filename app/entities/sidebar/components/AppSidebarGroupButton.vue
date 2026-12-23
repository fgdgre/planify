<script setup lang="ts">
import { tv } from 'tailwind-variants'
import { sidebarVariants } from '@shared/ui/sidebar'
import { resolveAppPath, useTourTarget } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import AppSidebarItemIcon from './AppSidebarItemIcon.vue'

const props = defineProps<{
  name: string
  open?: boolean
  icon?: string
  link?: string
  collapseSections?: boolean
  subListItem?: boolean
  activeItem?: boolean
  iconSize?: 'lg'
  testId?: string
  badge?: number
}>()

const badgeLabel = computed(() => (props.badge && props.badge > 99 ? '99+' : String(props.badge ?? '')))

const buttonRef = useTemplateRef('buttonRef')
if (props.link === ROUTES.HOME) useTourTarget('dashboardNav', buttonRef)
if (props.link === ROUTES.NOTIFICATIONS) useTourTarget('notificationsNav', buttonRef)
if (props.link === ROUTES.SETTINGS) useTourTarget('settingsNav', buttonRef)

const sidebarGroupItem = computed(() => tv({ extend: sidebarVariants.groupItem }))

const target = computed(() => (props.link ? resolveAppPath(props.link) : undefined))

const isActive = computed(() => {
  if (target.value) {
    return useRoute().path === target.value
  }
})

const handleLinkClick = () => {
  if (target.value) {
    navigateTo(target.value)
  }
}
</script>

<template>
  <button
    ref="buttonRef"
    @click="handleLinkClick"
    :class="[
      sidebarGroupItem({
        subListItem,
        activeItem: isActive,
        class: ['relative mt-0 pl-[6.5px] h-[33px]', collapseSections && 'p-0 w-[33px] overflow-hidden pl-[6.5px]'],
      }),
    ]"
    :data-testid="testId"
  >
    <AppSidebarItemIcon :icon :default-icon="!icon" group />
    <span
      v-if="badge && collapseSections"
      class="absolute top-1 right-1 size-2 rounded-full bg-white"
      :data-testid="testId && `${testId}-badge-dot`"
    />
    <Transition>
      <div v-if="!collapseSections" class="flex items-center w-full">
        <span class="py-1">
          {{ name }}
        </span>

        <span
          v-if="badge"
          class="ml-auto min-w-5 rounded-full bg-white px-1.5 text-center text-xs font-medium leading-5 text-[#18181b]"
          :data-testid="testId && `${testId}-badge`"
        >
          {{ badgeLabel }}
        </span>

        <Icon
          v-if="!link"
          :name="'heroicons:chevron-right'"
          mode="svg"
          class="ml-auto size-4 rotate-0 transition-transform text-sidebar-foreground"
          :class="[open && 'rotate-90']"
        />
      </div>
    </Transition>
  </button>
</template>

<style scoped>
.v-enter-active,
.v-leave-active {
  transition: all 0.2s ease;
}
</style>
