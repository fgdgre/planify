import { isDemoMode } from './demo-mode'

const DEMO_MORNING: [hours: number, minutes: number] = [10, 35]

let startedAt: number | null = null

export function currentTime(): Date {
  const now = new Date()
  if (!isDemoMode()) return now

  startedAt ??= now.getTime()
  const morning = new Date(now)
  morning.setHours(...DEMO_MORNING, 0, 0)

  return new Date(morning.getTime() + now.getTime() - startedAt)
}
