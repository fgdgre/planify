import type { DemoAccount } from '@shared/api/demo/director-protocol'

export const SAMPLE_ACCOUNTS: readonly { name: DemoAccount; color: string }[] = [
  { name: 'acme.com', color: '#2f78e0' },
  { name: 'studio.io', color: '#1f9a54' },
  { name: 'gmail.com', color: '#dc6b1f' },
]
