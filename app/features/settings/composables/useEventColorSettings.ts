import { useSettingsStore } from '@features/settings/stores/settings'
import { useGoogleCalendarStore } from '@entities/google-account'
import { useUserStore } from '@entities/user'
import { useSettings } from '@features/settings/composables/settings'
import { useAccountNames } from '@features/settings/composables/account-names'
import { EVENT_PALETTE, eventColor, INTERNAL_CALENDAR_COLOR, lookAlike, PRESET_COLORS, readableColor } from '@entities/calendar'
import type { EventColorConfig } from '@features/settings/types'

export const useEventColorSettings = () => {
  const settingsStore = useSettingsStore()
  const googleCalendarStore = useGoogleCalendarStore()
  const userStore = useUserStore()
  const { setUserPreferences } = useSettings()
  const { nameOf } = useAccountNames()

  const sources = computed<{ key: string; label: string; email?: string }[]>(() => [
    ...googleCalendarStore.accounts.map((account) => ({
      key: account.id,
      label: nameOf(account) || account.email,
      email: account.email,
    })),
    { key: 'internal', label: 'Planify events' },
  ])

  const draft = ref<Record<string, EventColorConfig>>({})
  const originalSnapshot = ref('')

  const defaultForKey = (key: string, index: number): EventColorConfig => {
    const source = key === 'internal'
      ? INTERNAL_CALENDAR_COLOR
      : (PRESET_COLORS[index % PRESET_COLORS.length] ?? INTERNAL_CALENDAR_COLOR)
    return { colorName: source.colorName, lightColors: { ...source.lightColors } }
  }

  const initDraft = () => {
    const prefs = settingsStore.preferences
    const newDraft: Record<string, EventColorConfig> = {}
    sources.value.forEach((source, index) => {
      const existing = prefs?.eventsColors[source.key]
      newDraft[source.key] = existing
        ? readableColor(existing)
        : defaultForKey(source.key, index)
    })
    draft.value = newDraft
    originalSnapshot.value = JSON.stringify(newDraft)
  }

  watch(
    [() => settingsStore.preferences, () => googleCalendarStore.accounts],
    initDraft,
    { immediate: true }
  )

  const isDirty = computed(() => JSON.stringify(draft.value) !== originalSnapshot.value)
  const isLoading = computed(() => settingsStore.loading && !settingsStore.preferences)

  const mainOf = (key: string) => draft.value[key]?.lightColors.main ?? ''

  const palette = EVENT_PALETTE.map(({ name, hex }) => ({ name, hex, main: eventColor(hex).lightColors.main }))

  const hexOf = (key: string) =>
    `#${(mainOf(key).match(/\d+/g) ?? ['128', '128', '128']).slice(0, 3).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`

  const isChosen = (key: string, main: string) => mainOf(key) === main

  const isOwnColor = (key: string) => !palette.some(({ main }) => isChosen(key, main))

  const isTaken = (key: string, main: string) => sources.value.some((source) => source.key !== key && mainOf(source.key) === main)

  const setColor = (key: string, hex: string) => {
    const current = draft.value[key]
    if (current) draft.value[key] = { ...eventColor(hex), colorName: current.colorName }
  }

  const alike = computed(() => {
    for (const [index, one] of sources.value.entries()) {
      const two = sources.value.slice(index + 1).find((other) => mainOf(one.key) && mainOf(other.key) && lookAlike(mainOf(one.key), mainOf(other.key)))
      if (two) return [one.label, two.label] as const
    }
    return null
  })

  const isSaving = ref(false)

  async function save() {
    if (!isDirty.value || !userStore.user) return
    isSaving.value = true
    const currentEventsColors = settingsStore.preferences?.eventsColors ?? {}
    await setUserPreferences(userStore.user.id, {
      eventsColors: { ...currentEventsColors, ...draft.value },
    })
    originalSnapshot.value = JSON.stringify(draft.value)
    isSaving.value = false
  }

  function discard() {
    initDraft()
  }

  return { palette, sources, draft, isDirty, isLoading, isSaving, hexOf, isChosen, isOwnColor, isTaken, setColor, alike, save, discard }
}
