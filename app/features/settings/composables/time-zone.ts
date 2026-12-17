import { useUserStore } from '@entities/user'
import { canonicalTimeZone, deviceTimeZone, isValidTimeZone, listTimeZones, timeZoneLabel } from '@shared/lib/time-zone'
import { defaultPreferences } from '../constants/preferences'
import { resolveTimeZone } from '../helpers/time-zone'
import { useSettingsStore } from '../stores/settings'
import { useSettings } from './settings'

export const useTimeZoneSetting = () => {
  const settingsStore = useSettingsStore()
  const userStore = useUserStore()
  const { setUserPreferences } = useSettings()
  const { preferences, loading } = storeToRefs(settingsStore)

  const deviceZone = deviceTimeZone()
  const now = new Date()

  const savedZone = computed(() => preferences.value?.timeZone ?? null)
  const timeZone = computed(() => resolveTimeZone(preferences.value))
  const isSaved = computed(() => savedZone.value !== null)
  const differsFromDevice = computed(() => isSaved.value && savedZone.value !== deviceZone)

  const options = computed(() =>
    listTimeZones([timeZone.value, deviceZone]).map((zone) => ({ value: zone, label: timeZoneLabel(zone, now) })),
  )

  const save = async (zone: string) => {
    if (!userStore.user || !isValidTimeZone(zone)) return

    const next = canonicalTimeZone(zone)
    if (next === savedZone.value) return

    await setUserPreferences(userStore.user.id, { ...(preferences.value ?? defaultPreferences), timeZone: next })
  }

  return {
    timeZone,
    isSaved,
    differsFromDevice,
    deviceZone,
    deviceLabel: timeZoneLabel(deviceZone, now),
    options,
    loading,
    save,
  }
}
