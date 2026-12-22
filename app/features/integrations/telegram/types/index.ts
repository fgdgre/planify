export type TelegramLinkStatus = {
  linked: boolean
  username: string | null
  leadMinutes: number[]
  messageDetails: string[]
  notificationTypes: string[]
}

export type TelegramLeadOption = {
  minutes: number
  label: string
  checked: boolean
  disabled: boolean
}

export type TelegramChoiceOption = {
  value: string
  label: string
  checked: boolean
  disabled: boolean
}

export type TelegramConnectLink = {
  url: string
  expiresAt: string
}
