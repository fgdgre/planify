import { ref } from 'vue'
import { useDb } from '@shared/api/supabase'
import { API } from '@shared/constants/api'
import { NOTIFICATION_PREFERENCE_KEYS, type NotificationPreferenceKey } from '../constants/types'

export type NotificationSwitches = Record<NotificationPreferenceKey, boolean>

const allOn = (): NotificationSwitches =>
  Object.fromEntries(NOTIFICATION_PREFERENCE_KEYS.map((key) => [key, true])) as NotificationSwitches

export const useNotificationPreferences = () => {
  const supabase = useDb()
  const switches = ref<NotificationSwitches>(allOn())
  const loading = ref(false)
  const error = ref<string | null>(null)

  const load = async (userId: string) => {
    loading.value = true
    error.value = null

    const { data, error: loadError } = await supabase
      .from(API.TABLES.NOTIFICATION_PREFERENCES)
      .select(NOTIFICATION_PREFERENCE_KEYS.join(','))
      .eq('user_id', userId)
      .maybeSingle()

    loading.value = false

    if (loadError) {
      error.value = loadError.message
      return
    }

    switches.value = { ...allOn(), ...((data ?? {}) as Partial<NotificationSwitches>) }
  }

  const setSwitches = async (userId: string, change: Partial<NotificationSwitches>) => {
    const previous = switches.value
    switches.value = { ...previous, ...change }
    error.value = null

    const { error: saveError } = await supabase
      .from(API.TABLES.NOTIFICATION_PREFERENCES)
      .upsert({ user_id: userId, ...change, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })

    if (saveError) {
      switches.value = previous
      error.value = saveError.message
      return false
    }

    return true
  }

  return { switches, loading, error, load, setSwitches }
}
