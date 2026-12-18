export type TelegramLinkStatus = {
  linked: boolean
  username: string | null
  leadMinutes: number[]
}

export type TelegramLeadOption = {
  minutes: number
  label: string
  checked: boolean
  disabled: boolean
}

export type TelegramConnectLink = {
  url: string
  expiresAt: string
}
