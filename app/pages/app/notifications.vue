<script setup lang="ts">
import { resolveAppPath } from '@shared/api/demo'
import { ROUTES } from '@shared/constants/routes'
import { trackClick } from '@shared/lib/analytics'
import {
  ChangeRow,
  groupByDay,
  opensEvent,
  toChange,
  toLogRow,
  useActivityLog,
  useActivityLogStore,
  useNotificationList,
  useNotificationListStore,
} from '@features/notification-center'
import type { NotificationFilter } from '@features/notification-center'
import { useSources } from '@features/settings'
import { useSyncOnReturn } from '@features/integrations/google-calendar'
import { useUnreadNotifications } from '@entities/notification'
import { useUserStore } from '@entities/user'
import { useTourTarget } from '@shared/api/demo'
import type { AppNotification } from '@shared/types/notification'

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
const { notifications, needs, others, counts, filter, search, hasActiveSearch, hasMore, loading, error } = storeToRefs(notificationListStore)
const { refreshNotifications, loadMoreNotifications } = useNotificationList()
const { latest, unreadCount, markAsRead, markAllAsRead } = useUnreadNotifications()

const activityLogStore = useActivityLogStore()
const {
  entries: logEntries,
  search: logSearch,
  hasActiveSearch: hasActiveLogSearch,
  hasMore: hasMoreLog,
  loading: logLoading,
  error: logError,
} = storeToRefs(activityLogStore)
const { refreshActivity, loadMoreActivity, restoreChange } = useActivityLog()

const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer')
const listRef = useTemplateRef('listRef')
useTourTarget('notificationsList', listRef)
useSyncOnReturn()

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

const readOne = async (id: string) => {
  const readAt = await markAsRead([id])
  if (readAt) notificationListStore.setReadAt([id], readAt)
}

const openNotification = async (id: string) => {
  const notification = [...needs.value, ...others.value].find((item) => item.id === id)
  if (!notification) return

  if (!notification.read_at) await readOne(id)

  if (notification.type === 'account_reconnect') {
    await router.push(resolveAppPath(ROUTES.SETTINGS))
    return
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

const setFilter = (value: NotificationFilter) => {
  if (value === filter.value) return
  notificationListStore.setFilter(value)
  refreshNotifications()
}

const FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'needs', label: 'Needs you' },
  { value: 'invitations', label: 'Invitations' },
  { value: 'changes', label: 'Changes' },
  { value: 'accounts', label: 'Accounts' },
]
const countOf = (value: NotificationFilter) => (value === 'all' ? undefined : value === 'needs' ? needs.value.length : counts.value[value])

const { sourceOf } = useSources()
const now = ref(new Date())
useIntervalFn(() => {
  now.value = new Date()
}, 60_000)

const toRow = (notification: AppNotification) => {
  const account = notificationListStore.accountOf(notification)
  return { change: toChange(notification, now.value), source: account ? sourceOf(account) : undefined }
}

const showsNeeds = computed(() => filter.value === 'needs' || (filter.value === 'all' && !hasActiveSearch.value))
const isOnlyNeeds = computed(() => filter.value === 'needs')

const groups = computed(() => {
  const waiting = showsNeeds.value && needs.value.length ? [{ label: 'Needs you', rows: needs.value.map(toRow) }] : []
  if (isOnlyNeeds.value) return waiting

  const rest = showsNeeds.value ? others.value : notifications.value
  return [...waiting, ...groupByDay(rest, now.value).map(({ label, items }) => ({ label, rows: items.map(toRow) }))]
})

const logGroups = computed(() => groupByDay(logEntries.value, now.value).map(({ label, items }) => ({ label, rows: items.map(toLogRow) })))

const view = computed(() => {
  const isLog = activeTab.value === 'log'
  const isEmpty = isLog ? !logGroups.value.length : !groups.value.length
  const isLoading = isLog ? logLoading.value : loading.value
  const failed = isLog ? logError.value : error.value

  return {
    isLog,
    hasMore: isLog ? hasMoreLog.value : !isOnlyNeeds.value && hasMore.value,
    loading: isLoading,
    error: failed,
    searching: isLog ? hasActiveLogSearch.value : hasActiveSearch.value,
    showSkeleton: isLoading && isEmpty,
    showEmpty: !isLoading && !failed && isEmpty,
  }
})
</script>

<template>
  <div ref="scrollContainer" class="flex flex-1 flex-col overflow-auto">
    <div class="mx-auto flex w-full max-w-[860px] flex-1 flex-col p-3 pb-12 tablet:p-4">
      <div class="flex flex-wrap items-center gap-3">
        <SupaSegmented
          v-bind="trackClick('notifications_filter')"
          :model-value="activeTab"
          :options="TABS"
          test-id-prefix="notifications-tab"
          @update:model-value="setTab"
        />
        <SupaInput
          v-model="searchInput"
          :placeholder="view.isLog ? 'Search your activity' : 'Search notifications'"
          leading-icon="lucide:search"
          :ui="{ wrapper: 'min-w-0 flex-1 basis-52 tablet:max-w-72' }"
        />
        <button
          v-if="!view.isLog && unreadCount > 0"
          type="button"
          class="ml-auto min-h-9 cursor-pointer text-sm font-medium text-primary-deep hover:underline pointer-coarse:min-h-11"
          data-testid="notifications-read-all"
          v-bind="trackClick('notifications_mark_all_read')"
          @click="readAll"
        >
          Mark all read
        </button>
      </div>

      <div v-if="!view.isLog" class="mt-3 flex gap-2 max-tablet:-mx-3 max-tablet:overflow-x-auto max-tablet:px-3 max-tablet:[scrollbar-width:none]" role="group" aria-label="Show">
        <button
          v-for="option in FILTERS"
          :key="option.value"
          type="button"
          class="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors pointer-coarse:h-11"
          :class="filter === option.value ? 'border-primary bg-primary-soft font-medium text-primary-deep' : 'border-border hover:border-primary'"
          :aria-pressed="filter === option.value"
          :data-testid="`notifications-filter-${option.value}`"
          @click="setFilter(option.value)"
        >
          {{ option.label }}
          <span v-if="countOf(option.value) !== undefined" class="text-xs font-normal tabular-nums opacity-70">{{ countOf(option.value) }}</span>
        </button>
      </div>

      <div v-if="view.error" class="mt-4 flex items-center justify-between gap-4 rounded-md border border-border p-4" data-testid="notifications-error">
        <SupaInlineAlert color="error" icon="lucide:triangle-alert" :message="`Couldn't load ${view.isLog ? 'your activity' : 'notifications'}: ${view.error}`" />
        <SupaButton variant="transparent" icon="lucide:rotate-ccw" v-bind="trackClick('notifications_refresh')" @click="refreshActive">
          Retry
        </SupaButton>
      </div>

      <div ref="listRef">
        <template v-if="view.isLog">
          <section v-for="group in logGroups" :key="group.label">
            <h2 class="pt-6 pb-2 text-sm font-medium text-black/60">{{ group.label }}</h2>
            <div v-for="row in group.rows" :key="row.id" class="flex items-start gap-3 border-t border-black/8 py-2.5" data-testid="log-row">
              <SupaIcon :name="row.icon" :ui="{ icon: 'mt-0.5 size-[18px] shrink-0 text-primary-deep' }" />
              <div class="min-w-0 flex-1">
                <p class="text-[15px] leading-5 wrap-anywhere">{{ row.title }}</p>
                <p class="text-sm leading-5 wrap-anywhere text-black/60">{{ row.details }}, {{ row.time }}</p>
              </div>
              <SupaButton v-if="row.canRestore" outline size="sm" @click="restoreChange(row.id)">Restore</SupaButton>
            </div>
          </section>
        </template>
        <template v-else>
          <section v-for="group in groups" :key="group.label" :data-testid="`notifications-${group.label.toLowerCase().replace(' ', '-')}`">
            <h2 class="pt-6 pb-2 text-sm font-medium" :class="group.label === 'Needs you' ? 'text-primary-deep' : 'text-black/60'">{{ group.label }}</h2>
            <ChangeRow
              v-for="{ change, source } in group.rows"
              :key="change.id"
              :change="change"
              :source="source"
              show-author
              data-testid="notification-row"
              @open="openNotification(change.id)"
              @read="readOne(change.id)"
            />
          </section>
        </template>
      </div>

      <div v-if="view.showSkeleton" class="mt-6 flex flex-col gap-2">
        <SupaSkeleton v-for="n in 6" :key="n" class="h-12 rounded-lg" />
      </div>

      <div v-if="view.showEmpty" class="flex flex-1 items-center justify-center p-10 text-center text-sm text-black/60">
        <p v-if="view.searching">Nothing matches your search.</p>
        <p v-else-if="view.isLog">No activity yet. What you create, change or delete in Planify will show up here.</p>
        <p v-else-if="isOnlyNeeds">Nothing needs you. Invitations without an answer show up here.</p>
        <p v-else-if="filter !== 'all'">Nothing of this kind yet.</p>
        <p v-else>No notifications yet. Events added to your connected calendars will show up here.</p>
      </div>

      <div v-if="view.hasMore && view.loading" class="flex items-center justify-center py-4">
        <SupaSpinner />
      </div>
    </div>
  </div>
</template>
