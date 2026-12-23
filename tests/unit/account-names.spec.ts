import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, defineStore, setActivePinia, storeToRefs } from 'pinia'
import { computed, ref } from 'vue'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const COLOR = { colorName: 'personal', lightColors: { main: 'rgb(1, 1, 1)', container: 'rgba(1, 1, 1, 0.2)', onContainer: 'rgb(1, 1, 1)' } }
const WORK = { id: 'acc-1', email: 'me@work.test', display_name: 'Google Name' }
const BARE = { id: 'acc-2', email: 'me@home.test', display_name: null }

const upsert = vi.fn()
vi.mock('@shared/api/supabase', () => ({ useDb: () => ({ from: () => ({ upsert }) }) }))
vi.mock('@shared/lib/toast', () => ({ useToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }))
vi.mock('@entities/calendar', () => ({ PRESET_COLORS: [], INTERNAL_CALENDAR_COLOR: COLOR }))
vi.mock('@entities/user', () => ({ useUserStore: () => ({ user: { id: USER_ID } }) }))
vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('defineStore', defineStore)
vi.stubGlobal('storeToRefs', storeToRefs)

const { userPreferencesSchema } = await import('@features/settings/schemas/preferences')
const { useSettingsStore } = await import('@features/settings/stores/settings')
const { useAccountNames } = await import('@features/settings/composables/account-names')

const saved = () => upsert.mock.calls.at(-1)![0].preferences

beforeEach(() => {
  setActivePinia(createPinia())
  upsert.mockReset().mockResolvedValue({ error: null })
  useSettingsStore().setUserPreferences({ eventsColors: { internal: COLOR }, timeZone: 'Europe/Kyiv', accountNames: { 'acc-1': 'Work' } })
})

describe('account names in the preferences', () => {
  it('are kept, and may be missing', () => {
    expect(userPreferencesSchema.parse({ eventsColors: {}, accountNames: { a: 'Work' } }).accountNames).toEqual({ a: 'Work' })
    expect(userPreferencesSchema.parse({ eventsColors: {} }).accountNames).toBeUndefined()
  })

  it('are dropped when broken, without rejecting the colors', () => {
    const parsed = userPreferencesSchema.safeParse({ eventsColors: { internal: COLOR }, accountNames: { a: 5 } })

    expect(parsed.success).toBe(true)
    expect(parsed.data?.eventsColors.internal).toEqual(COLOR)
    expect(parsed.data?.accountNames).toBeUndefined()
  })
})

describe('useAccountNames', () => {
  it('uses the saved name, then the Google name, then nothing', () => {
    const { nameOf } = useAccountNames()

    expect(nameOf(WORK)).toBe('Work')
    expect(nameOf({ ...WORK, id: 'acc-9' })).toBe('Google Name')
    expect(nameOf(BARE)).toBe('')
  })

  it('uses the name from the color settings before the Google name', () => {
    useSettingsStore().setUserPreferences({
      eventsColors: { 'acc-1': { ...COLOR, colorName: 'Office' }, 'acc-9': { ...COLOR, colorName: ' University ' }, 'acc-8': { ...COLOR, colorName: 'blue' } },
      accountNames: { 'acc-1': 'Work' },
    })
    const { nameOf } = useAccountNames()

    expect(nameOf(WORK)).toBe('Work')
    expect(nameOf({ ...WORK, id: 'acc-9' })).toBe('University')
    expect(nameOf({ ...WORK, id: 'acc-8' })).toBe('Google Name')
  })

  it('saves a trimmed name next to the other preferences', async () => {
    await useAccountNames().save(BARE, '  Home  ')

    expect(saved().accountNames).toEqual({ 'acc-1': 'Work', 'acc-2': 'Home' })
    expect(saved().eventsColors).toEqual({ internal: COLOR })
    expect(saved().timeZone).toBe('Europe/Kyiv')
  })

  it('goes back to the Google name when the field is cleared', async () => {
    const { nameOf, save } = useAccountNames()
    await save(WORK, '   ')

    expect(saved().accountNames).toEqual({})
    expect(nameOf(WORK)).toBe('Google Name')
  })

  it('clears the old name from the color settings too, and keeps the color', async () => {
    useSettingsStore().setUserPreferences({ eventsColors: { 'acc-1': { ...COLOR, colorName: 'Office' } } })
    const { nameOf, save } = useAccountNames()
    expect(nameOf(WORK)).toBe('Office')

    await save(WORK, '')

    expect(nameOf(WORK)).toBe('Google Name')
    expect(saved().eventsColors['acc-1']).toEqual({ ...COLOR, colorName: '' })
  })

  it('does not save when nothing changed', async () => {
    const { save } = useAccountNames()
    await save(WORK, 'Work ')
    await save(BARE, '')
    await save({ ...WORK, id: 'acc-9' }, '')

    expect(upsert).not.toHaveBeenCalled()
  })

  it('cuts a very long name', async () => {
    await useAccountNames().save(WORK, 'x'.repeat(200))

    expect(saved().accountNames['acc-1']).toHaveLength(60)
  })
})
