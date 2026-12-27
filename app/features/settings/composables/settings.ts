import { useDb } from '@shared/api/supabase'
import { useSettingsStore } from "@features/settings/stores/settings";
import type { EventColorConfig, UserPreferences } from "@features/settings/types";
import { PRESET_COLORS, INTERNAL_CALENDAR_COLOR, lookAlike } from '@entities/calendar'
import { userPreferencesSchema } from "@features/settings/schemas/preferences";
import { defaultPreferences } from "@features/settings/constants/preferences";
import { resolveTimeZone } from "@features/settings/helpers/time-zone";
import { useToast } from "@shared/lib/toast";
import type { GoogleAccount } from "@shared/types/google";
import { API } from '@shared/constants/api'

export const useSettings = () => {
  const settingsStore = useSettingsStore()
  const supabase = useDb()

  const getUserPreferences = async (userId: string) => {
    settingsStore.setLoading(true)

    const { data, error } = await supabase
      .from(API.TABLES.SETTINGS)
      .select('preferences')
      .eq('user_id', userId)
      .maybeSingle()

    settingsStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return
    }

    if (!data) {
      settingsStore.setUserPreferences(defaultPreferences)
      void setUserPreferences(userId, defaultPreferences)
      return
    }

    const parsed = userPreferencesSchema.safeParse(data?.preferences)

    if (!parsed.success) {
      useToast().showErrorToast({ title: 'Error', description: 'Invalid preferences' })
      return
    }

    settingsStore.setUserPreferences(parsed.data)

    if (!parsed.data.timeZone) await storeDeviceTimeZone(userId, parsed.data)
  }

  const storeDeviceTimeZone = async (userId: string, preferences: UserPreferences) => {
    const withZone = { ...preferences, timeZone: resolveTimeZone(preferences) }
    const { error } = await supabase
      .from(API.TABLES.SETTINGS)
      .upsert({ user_id: userId, preferences: withZone, updated_at: new Date().toISOString() })

    if (!error) settingsStore.setUserPreferences({ ...withZone, ...settingsStore.preferences })
  }

  const setUserPreferences = async (userId: string, preferences: UserPreferences) => {
    const merged = { ...settingsStore.preferences, ...preferences }
    const parsed = userPreferencesSchema.parse({ ...merged, timeZone: resolveTimeZone(merged) })
    settingsStore.setLoading(true)

    const { error } = await supabase
      .from(API.TABLES.SETTINGS)
      .upsert({
        user_id: userId,
        preferences: parsed,
        updated_at: new Date().toISOString(),
      })

    settingsStore.setLoading(false)

    if (error) {
      useToast().showErrorToast({ title: 'Error', description: error.message })
      return
    }

    useToast().showSuccessToast({ title: 'Success', description: 'Preferences updated successfully' })
    settingsStore.setUserPreferences(parsed)
  }

  const setEventColor = (
    preferences: UserPreferences,
    sourceKey: string,
    config: EventColorConfig
  ) => {
    settingsStore.setUserPreferences({
      ...preferences,
      eventsColors: {
        ...preferences?.eventsColors,
        [sourceKey]: config,
      },
    })
  }

  /**
   * Ensures every Google account has a color in preferences.
   * Assigns PRESET_COLORS by account creation order for new accounts.
   */
  const syncAccountColors = async (userId: string, accounts: GoogleAccount[]) => {
    const current: UserPreferences = settingsStore.preferences ?? { ...defaultPreferences }
    const updatedColors: Record<string, EventColorConfig> = { ...current.eventsColors }

    // Ensure internal is always set
    if (!updatedColors['internal']) {
      updatedColors['internal'] = INTERNAL_CALENDAR_COLOR
    }

    // Sort oldest first so color assignment is stable
    const sorted = [...accounts].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )

    let changed = false
    sorted.forEach((account, index) => {
      if (!updatedColors[account.id]) {
        const isFree = ({ lightColors }: EventColorConfig) => !Object.values(updatedColors).some((used) => lookAlike(used.lightColors.main, lightColors.main))
        const preset = PRESET_COLORS.find(isFree) ?? PRESET_COLORS[index % PRESET_COLORS.length]!
        updatedColors[account.id] = preset
        changed = true
      }
    })

    if (changed) {
      const updated: UserPreferences = { ...current, eventsColors: updatedColors }
      settingsStore.setUserPreferences(updated)
      await setUserPreferences(userId, updated)
    }
  }

  return {
    getUserPreferences,
    setUserPreferences,
    setEventColor,
    syncAccountColors,
  }
}
