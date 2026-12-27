import { INTERNAL_CALENDAR_COLOR, INTERNAL_SOURCE_ID, PRESET_COLORS } from '@entities/calendar'
import { useGoogleCalendarStore } from '@entities/google-account'
import { useSettingsStore } from '../stores/settings'
import { useAccountNames } from './account-names'

export interface EventSource {
  id: string
  label: string
  email?: string
  color: string
}

export const useSources = () => {
  const googleCalendarStore = useGoogleCalendarStore()
  const settingsStore = useSettingsStore()
  const { nameOf } = useAccountNames()

  const sources = computed<EventSource[]>(() => {
    const colors = settingsStore.preferences?.eventsColors ?? {}

    return [
      ...googleCalendarStore.accounts.map((account, index) => ({
        id: account.id,
        label: nameOf(account) || account.email,
        email: account.email,
        color: (colors[account.id] ?? PRESET_COLORS[index % PRESET_COLORS.length]!).lightColors.main,
      })),
      { id: INTERNAL_SOURCE_ID, label: 'Planify', color: (colors[INTERNAL_SOURCE_ID] ?? INTERNAL_CALENDAR_COLOR).lightColors.main },
    ]
  })

  const sourceOf = (id: string | null | undefined) => sources.value.find((source) => source.id === (id || INTERNAL_SOURCE_ID))

  return { sources, sourceOf }
}
