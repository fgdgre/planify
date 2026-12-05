<script setup lang="ts">
import {
  opensEvent,
  toLogToast,
  toNotificationToast,
  useActivityLog,
  useActivityLogStore,
  useNotificationList,
  useNotificationListStore,
} from '@features/notification-center'
import { useUnreadNotifications } from '@entities/notification'
import { useUserStore } from '@entities/user'

definePageMeta({
  layout: 'app',
  title: 'Notifications',
  middleware: ['google-calendar-events'],
})

type Tab = 'notifications' | 'log'

const TABS: { value: Tab; label: string }[] = [
  { value: 'notifications', label: 'Notifications' },
  { value: 'log', label: 'Log' },
]

const route = useRoute()
const router = useRouter()
const { user } = storeToRefs(useUserStore())

const activeTab = computed<Tab>(() => (route.query.tab === 'log' ? 'log' : 'notifications'))

const setTab = (tab: Tab) => {
  if (tab === activeTab.value) return
  router.replace({ query: { ...route.query, tab: tab === 'log' ? 'log' : undefined } })
}

const notificationListStore = useNotificationListStore()
const { notifications, search, hasActiveSearch, hasMore, loading, total, error } = storeToRefs(notificationListStore)
const { refreshNotifications, loadMoreNotifications } = useNotificationList()
const { latest, unreadCount, markAsRead, markAllAsRead } = useUnreadNotifications()

const activityLogStore = useActivityLogStore()
const {
  entries: logEntries,
  search: logSearch,
  hasActiveSearch: hasActiveLogSearch,
  hasMore: hasMoreLog,
  loading: logLoading,
  total: logTotal,
  error: logError,
} = storeToRefs(activityLogStore)
const { refreshActivity, loadMoreActivity } = useActivityLog()

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')

useInfiniteScroll(
  scrollContainer,
  () => (activeTab.value === 'log' ? loadMoreActivity() : loadMoreNotifications()),
  {
    distance: 200,
    canLoadMore: () => activeTab.value === 'log'
      ? hasMoreLog.value && !logLoading.value
      : hasMore.value && !loading.value,
  }
)

const refreshActive = () => (activeTab.value === 'log' ? refreshActivity() : refreshNotifications())

await refreshActive()

watch(activeTab, () => {
  searchInput.value = activeTab.value === 'log' ? logSearch.value : search.value
  refreshActive()
})

watch(latest, (notification) => {
  if (notification) notificationListStore.addNotification(notification)
})

const readAll = async () => {
  if (!user.value) return
  const readAt = await markAllAsRead(user.value.id)
  if (readAt) notificationListStore.setReadAt('all', readAt)
}

const openNotification = async (id: string) => {
  const notification = notifications.value.find((item) => item.id === id)
  if (!notification) return

  if (!notification.read_at) {
    const readAt = await markAsRead([id])
    if (readAt) notificationListStore.setReadAt([id], readAt)
  }

  if (opensEvent(notification)) {
    await router.replace({ query: { ...route.query, eventId: notification.calendar_event_id } })
  }
}

const searchInput = ref(activeTab.value === 'log' ? logSearch.value : search.value)
const debouncedRefresh = useDebounceFn(() => refreshActive(), 350)

watch(searchInput, (val) => {
  if (activeTab.value === 'log') activityLogStore.setSearch(val)
  else notificationListStore.setSearch(val)
  debouncedRefresh()
})

const toasts = computed(() => notifications.value.map(toNotificationToast))
const logToasts = computed(() => logEntries.value.map(toLogToast))

const view = computed(() => {
  const isLog = activeTab.value === 'log'
  const items = isLog ? logToasts.value : toasts.value
  const isLoading = isLog ? logLoading.value : loading.value
  const failed = isLog ? logError.value : error.value

  return {
    isLog,
    items,
    total: isLog ? logTotal.value : total.value,
    hasMore: isLog ? hasMoreLog.value : hasMore.value,
    loading: isLoading,
    error: failed,
    searching: isLog ? hasActiveLogSearch.value : hasActiveSearch.value,
    showSkeleton: isLoading && items.length === 0,
    showEmpty: !isLoading && !failed && items.length === 0,
  }
})
</script>

<template>
  <div ref="scrollContainer" class="flex flex-col flex-1 overflow-auto">
    <div class="mx-auto flex flex-col flex-1 p-4 gap-4 w-full max-w-[720px]">
      <SupaInput
        v-model="searchInput"
        :placeholder="view.isLog ? 'Search your activity...' : 'Search notifications...'"
        leading-icon="lucide:search"
        :ui="{ wrapper: 'w-full' }"
      />

      <div class="flex items-center justify-between gap-3">
        <div class="flex shrink-0 items-center gap-1 rounded-md border border-border p-1">
          <button
            v-for="tab in TABS"
            :key="tab.value"
            type="button"
            class="rounded px-3 py-1 text-xs font-medium transition-colors"
            :class="activeTab === tab.value
              ? 'bg-primary text-[#18181b]'
              : 'text-placeholder hover:text-foreground'"
            :data-testid="`notifications-tab-${tab.value}`"
            @click="setTab(tab.value)"
          >
            {{ tab.label }}
          </button>
        </div>

        <SupaButton
          color="primary"
          size="sm"
          :disabled="unreadCount === 0 || view.isLog"
          :ui="{ button: view.isLog ? 'invisible' : '' }"
          data-testid="notifications-read-all"
          @click="readAll"
        >
          <span class="flex items-center gap-1.5">
            Read all
            <SupaIcon name="lucide:check" size="xs" />
          </span>
        </SupaButton>
      </div>

      <div v-if="view.total > 0" class="text-xs text-placeholder">
        Showing {{ view.items.length }} of {{ view.total }}
      </div>

      <div
        v-if="view.error"
        class="flex items-center justify-between gap-4 rounded-md border border-border p-4"
        data-testid="notifications-error"
      >
        <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="`Couldn't load ${view.isLog ? 'your activity' : 'notifications'}: ${view.error}`" />
        <SupaButton variant="transparent" icon="lucide:rotate-ccw" @click="refreshActive">
          Retry
        </SupaButton>
      </div>

      <SupaToastsGroup
        v-if="view.items.length"
        :toasts="view.items"
        static-position
        @toast-click="(id) => !view.isLog && openNotification(id)"
      />

      <div v-if="view.showSkeleton" class="flex flex-col gap-[10px]">
        <SupaSkeleton
          v-for="n in 4"
          :key="`skeleton-${n}`"
          class="h-[96px] rounded-lg"
        />
      </div>

      <div
        v-if="view.showEmpty"
        class="flex flex-1 items-center justify-center rounded-md border border-dashed border-border p-10 text-center text-sm text-placeholder"
      >
        <p v-if="view.searching">
          Nothing matches your search.
        </p>
        <p v-else-if="view.isLog">
          No activity yet. What you create, change or delete in Planify will show up here.
        </p>
        <p v-else>
          No notifications yet. Events added to your connected calendars will show up here.
        </p>
      </div>

      <div v-if="view.hasMore && view.loading" class="flex items-center justify-center py-4">
        <SupaSpinner />
      </div>
    </div>
  </div>
</template>
