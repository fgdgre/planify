import { createPinia, defineStore, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { expect, it, vi } from 'vitest'
import { PRESET_COLORS } from '@entities/calendar/constants/colors'

vi.stubGlobal('defineStore', defineStore)
vi.stubGlobal('ref', ref)
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: () => ({ upsert: async () => ({ error: null }) }) }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }))
vi.mock('@entities/calendar', async () => import('@entities/calendar/constants/colors'))

const { useSettings } = await import('@features/settings/composables/settings')
const { useSettingsStore } = await import('@features/settings/stores/settings')

it('a new account gets a color that no other calendar has', async () => {
  setActivePinia(createPinia())
  const store = useSettingsStore()
  store.setUserPreferences({ eventsColors: { old: PRESET_COLORS[1]!, internal: PRESET_COLORS[0]! } })

  const account = (id: string, day: number) => ({ id, created_at: `2026-12-0${day}T10:00:00Z` }) as never
  await useSettings().syncAccountColors('u1', [account('old', 1), account('new', 2), account('newest', 3)])

  const mains = Object.values(store.preferences!.eventsColors).map(({ lightColors }) => lightColors.main)
  expect(new Set(mains).size).toBe(4)
})
