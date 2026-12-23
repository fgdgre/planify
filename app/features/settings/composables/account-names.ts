import { useUserStore } from '@entities/user'
import type { GoogleAccount } from '@shared/types/google'
import { ACCOUNT_NAME_MAX_LENGTH } from '../constants/account-names'
import { defaultPreferences } from '../constants/preferences'
import { accountLabel } from '../helpers/account-label'
import { useSettingsStore } from '../stores/settings'
import { useSettings } from './settings'

type NamedAccount = Pick<GoogleAccount, 'id' | 'display_name'>

export const useAccountNames = () => {
  const settingsStore = useSettingsStore()
  const userStore = useUserStore()
  const { setUserPreferences } = useSettings()
  const { preferences, loading } = storeToRefs(settingsStore)

  const savedNames = computed(() => preferences.value?.accountNames ?? {})

  const nameOf = (account: NamedAccount) =>
    savedNames.value[account.id] ?? accountLabel(preferences.value, account.id) ?? account.display_name ?? ''

  const save = async (account: NamedAccount, value: string) => {
    const name = value.trim().slice(0, ACCOUNT_NAME_MAX_LENGTH)
    const { [account.id]: previous, ...others } = savedNames.value
    const colors = preferences.value?.eventsColors ?? {}
    const color = colors[account.id]
    const hasLabel = accountLabel(preferences.value, account.id) !== null
    const isUnchanged = name ? name === nameOf(account) : previous === undefined && !hasLabel
    if (!userStore.user || isUnchanged) return

    await setUserPreferences(userStore.user.id, {
      ...(preferences.value ?? defaultPreferences),
      accountNames: name ? { ...others, [account.id]: name } : others,
      ...(color && !name && { eventsColors: { ...colors, [account.id]: { ...color, colorName: '' } } }),
    })
  }

  return { nameOf, save, loading }
}
