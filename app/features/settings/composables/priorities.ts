import { sourceIdOf } from '@entities/calendar'
import { DEFAULT_PRIORITY, isPriority, type EventPriority } from '@shared/lib/priority'
import { useUserStore } from '@entities/user'
import { defaultPreferences } from '../constants/preferences'
import { useSettingsStore } from '../stores/settings'
import { useSettings } from './settings'

type Prioritized = Parameters<typeof sourceIdOf>[0] & { priority?: string | null }

export const usePriorities = () => {
  const settingsStore = useSettingsStore()
  const userStore = useUserStore()
  const { setUserPreferences } = useSettings()
  const { preferences, loading } = storeToRefs(settingsStore)

  const defaultOf = (sourceId: string): EventPriority => preferences.value?.priorities?.[sourceId] ?? DEFAULT_PRIORITY

  const priorityOf = (event: Prioritized): EventPriority => (isPriority(event.priority) ? event.priority : defaultOf(sourceIdOf(event)))

  const saveDefault = async (sourceId: string, priority: EventPriority) => {
    if (!userStore.user || priority === defaultOf(sourceId)) return

    await setUserPreferences(userStore.user.id, {
      ...(preferences.value ?? defaultPreferences),
      priorities: { ...preferences.value?.priorities, [sourceId]: priority },
    })
  }

  return { defaultOf, priorityOf, saveDefault, loading }
}
