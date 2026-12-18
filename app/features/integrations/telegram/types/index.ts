export type TelegramLinkStatus = {
  linked: boolean
  username: string | null
  leadMinutes: number
}

export type TelegramConnectLink = {
  url: string
  expiresAt: string
}
