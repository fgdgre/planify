export type ConnectedBrowser = { id: string; label: string; isThis: boolean }

export type BrowserLinkStatus = {
  publicKey: string
  browsers: ConnectedBrowser[]
  notificationTypes: string[]
}

export type BrowserLinkState = 'loading' | 'failed' | 'unsupported' | 'blocked' | 'off' | 'waiting' | 'on'
