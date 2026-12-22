import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { computed, ref } from 'vue'
import { createFakeClient } from '@shared/api/demo/fake-client'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const DEVICE_ZONE = 'Europe/Kyiv'
const COLOR = { colorName: 'personal', lightColors: { main: 'rgb(1, 1, 1)', container: 'rgba(1, 1, 1, 0.2)', onContainer: 'rgb(1, 1, 1)' } }

let db: ReturnType<typeof createFakeClient>
const toast = { showErrorToast: vi.fn(), showSuccessToast: vi.fn() }

vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: (table: string) => db.from(table as never) }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => toast }))
vi.mock('@entities/calendar', () => ({ PRESET_COLORS: [], INTERNAL_CALENDAR_COLOR: COLOR }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: USER_ID } }) }))
vi.mock('@shared/lib/time-zone', async (original) => ({
  ...(await original<typeof import('@shared/lib/time-zone')>()),
  deviceTimeZone: () => DEVICE_ZONE,
}))
vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('defineStore', defineStore)
vi.stubGlobal('storeToRefs', storeToRefs)

const { userPreferencesSchema } = await import('@features/settings/schemas/preferences')
const { resolveTimeZone } = await import('@features/settings/helpers/time-zone')
const { useSettings } = await import('@features/settings/composables/settings')
const { useSettingsStore } = await import('@features/settings/stores/settings')
const { useTimeZoneSetting } = await import('@features/settings/composables/time-zone')

const dbWith = (preferences?: object) => createFakeClient({
  calendar_events: [],
  google_accounts: [],
  notes: [],
  notifications: [],
  activity_log: [],
  notification_preferences: [],
  settings: preferences ? [{ user_id: USER_ID, preferences, created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z' }] as never : [],
})

const storedPreferences = async () => {
  const { data } = await db.from('settings' as never).select('preferences').eq('user_id', USER_ID).maybeSingle()
  return (data as { preferences: Record<string, unknown> } | null)?.preferences ?? null
}

beforeEach(() => {
  setActivePinia(createPinia())
  toast.showErrorToast.mockReset()
  toast.showSuccessToast.mockReset()
  db = dbWith()
})

describe('userPreferencesSchema', () => {
  it('keeps a valid time zone', () => {
    expect(userPreferencesSchema.parse({ eventsColors: {}, timeZone: 'Asia/Tokyo' }).timeZone).toBe('Asia/Tokyo')
  })

  it('accepts preferences saved before the time zone existed', () => {
    expect(userPreferencesSchema.parse({ eventsColors: {} }).timeZone).toBeUndefined()
  })

  it('drops an unknown time zone without rejecting the other preferences', () => {
    const parsed = userPreferencesSchema.safeParse({ eventsColors: { internal: COLOR }, timeZone: 'Mars/Olympus' })

    expect(parsed.success).toBe(true)
    expect(parsed.data?.timeZone).toBeUndefined()
    expect(parsed.data?.eventsColors.internal).toEqual(COLOR)
  })
})

describe('resolveTimeZone', () => {
  it('uses the saved zone', () => {
    expect(resolveTimeZone({ eventsColors: {}, timeZone: 'Asia/Tokyo' })).toBe('Asia/Tokyo')
  })

  it('follows the device when nothing is saved or loaded', () => {
    expect(resolveTimeZone({ eventsColors: {} })).toBe(DEVICE_ZONE)
    expect(resolveTimeZone(null)).toBe(DEVICE_ZONE)
  })
})

describe('useSettings and the time zone', () => {
  it('stores the device zone with the first preferences of a new user', async () => {
    await useSettings().getUserPreferences(USER_ID)
    await vi.waitFor(async () => expect((await storedPreferences())?.timeZone).toBe(DEVICE_ZONE))
  })

  it('stores the device zone once when existing preferences have none, without a toast', async () => {
    db = dbWith({ eventsColors: { internal: COLOR } })

    await useSettings().getUserPreferences(USER_ID)

    expect(await storedPreferences()).toEqual({ eventsColors: { internal: COLOR }, timeZone: DEVICE_ZONE })
    expect(useSettingsStore().preferences?.timeZone).toBe(DEVICE_ZONE)
    expect(toast.showSuccessToast).not.toHaveBeenCalled()
  })

  it('leaves a zone that is already saved alone', async () => {
    db = dbWith({ eventsColors: {}, timeZone: 'Asia/Tokyo' })

    await useSettings().getUserPreferences(USER_ID)

    expect((await storedPreferences())?.timeZone).toBe('Asia/Tokyo')
  })

  it('stays unsaved and quiet when storing the device zone fails', async () => {
    const real = dbWith({ eventsColors: { internal: COLOR } })
    db = {
      ...real,
      from: (table: never) => {
        const query = real.from(table) as unknown as Record<string, unknown>
        query.upsert = () => Promise.resolve({ data: null, error: { message: 'offline' } })
        return query
      },
    } as never

    await useSettings().getUserPreferences(USER_ID)

    expect(useSettingsStore().preferences).toEqual({ eventsColors: { internal: COLOR } })
    expect(toast.showErrorToast).not.toHaveBeenCalled()
  })

  it('keeps the saved zone when only colours are saved', async () => {
    db = dbWith({ eventsColors: { internal: COLOR }, timeZone: 'Asia/Tokyo' })
    const { getUserPreferences, setUserPreferences } = useSettings()
    await getUserPreferences(USER_ID)

    await setUserPreferences(USER_ID, { eventsColors: { internal: COLOR, work: COLOR } })

    const stored = await storedPreferences()
    expect(stored?.timeZone).toBe('Asia/Tokyo')
    expect(Object.keys(stored?.eventsColors as object)).toEqual(['internal', 'work'])
  })
})

describe('useTimeZoneSetting', () => {
  it('shows the device zone as saved once older preferences have loaded', async () => {
    db = dbWith({ eventsColors: {} })
    await useSettings().getUserPreferences(USER_ID)
    const setting = useTimeZoneSetting()

    expect(setting.timeZone.value).toBe(DEVICE_ZONE)
    expect(setting.isSaved.value).toBe(true)
    expect(setting.differsFromDevice.value).toBe(false)
  })

  it('saves a chosen zone and keeps the colours', async () => {
    db = dbWith({ eventsColors: { internal: COLOR } })
    await useSettings().getUserPreferences(USER_ID)
    const setting = useTimeZoneSetting()

    await setting.save('Asia/Tokyo')

    expect(await storedPreferences()).toEqual({ eventsColors: { internal: COLOR }, timeZone: 'Asia/Tokyo' })
    expect(setting.timeZone.value).toBe('Asia/Tokyo')
    expect(setting.isSaved.value).toBe(true)
    expect(setting.differsFromDevice.value).toBe(true)
  })

  it('refuses an unknown zone', async () => {
    db = dbWith({ eventsColors: {}, timeZone: 'Asia/Tokyo' })
    await useSettings().getUserPreferences(USER_ID)
    const setting = useTimeZoneSetting()

    await setting.save('Mars/Olympus')

    expect((await storedPreferences())?.timeZone).toBe('Asia/Tokyo')
  })

  it('offers the saved zone and the device zone in the list', async () => {
    db = dbWith({ eventsColors: {}, timeZone: 'Etc/GMT+5' })
    await useSettings().getUserPreferences(USER_ID)
    const values = useTimeZoneSetting().options.value.map((option) => option.value)

    expect(values).toContain('Etc/GMT+5')
    expect(values).toContain(DEVICE_ZONE)
  })
})
