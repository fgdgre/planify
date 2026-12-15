import type { AnalyticsTransport } from './client'
import { AMPLITUDE_PRIVACY, EVENT_BUDGET } from './config'

type AmplitudeSdk = Pick<
  typeof import('@amplitude/analytics-browser/lite'),
  'init' | 'track' | 'identify' | 'setUserId' | 'reset' | 'flush' | 'setTransport' | 'setOptOut' | 'Identify'
>

export interface AmplitudeOptions {
  apiKey: string
  serverZone: 'EU' | 'US'
  serverUrl?: string
}

const SILENT_LOG_LEVEL = 0

function createMemoryStorage<T>() {
  const values = new Map<string, T>()

  return {
    isEnabled: async () => true,
    get: async (key: string) => values.get(key),
    getRaw: async (key: string) => (values.has(key) ? JSON.stringify(values.get(key)) : undefined),
    set: async (key: string, value: T) => {
      values.set(key, value)
    },
    remove: async (key: string) => {
      values.delete(key)
    },
    reset: async () => {
      values.clear()
    },
  }
}

export function createAmplitudeTransport(
  { apiKey, serverZone, serverUrl }: AmplitudeOptions,
  load: () => Promise<AmplitudeSdk> = () => import('@amplitude/analytics-browser/lite'),
): AnalyticsTransport {
  let sdk: AmplitudeSdk | null = null
  let loading = false
  let dead = false
  let queue: Array<(sdk: AmplitudeSdk) => void> = []

  const start = (loaded: AmplitudeSdk) => {
    if (dead) return

    loaded.init(apiKey, undefined, {
      serverZone,
      ...(serverUrl && { serverUrl }),
      identityStorage: AMPLITUDE_PRIVACY.identityStorage,
      autocapture: false,
      remoteConfig: { fetchRemoteConfig: false },
      enableDiagnostics: false,
      logLevel: SILENT_LOG_LEVEL,
      trackingOptions: { ipAddress: AMPLITUDE_PRIVACY.trackIpAddress },
      storageProvider: createMemoryStorage(),
    })
    sdk = loaded

    const queued = queue
    queue = []
    queued.forEach((call) => call(loaded))
  }

  const run = (call: (sdk: AmplitudeSdk) => void) => {
    if (dead) return

    if (sdk) {
      call(sdk)
      return
    }

    if (queue.length < EVENT_BUDGET.maxQueuedBeforeReady) queue.push(call)
    if (loading) return

    loading = true
    load()
      .then(start)
      .catch(() => {
        dead = true
        queue = []
      })
  }

  return {
    track: (event, props) => run((amplitude) => amplitude.track(event, props)),
    identify: (userId, userProps) =>
      run((amplitude) => {
        amplitude.setUserId(userId)

        const entries = Object.entries(userProps)
        if (entries.length === 0) return

        const identify = new amplitude.Identify()
        for (const [key, value] of entries) identify.setOnce(key, value)
        amplitude.identify(identify)
      }),
    reset: () => run((amplitude) => amplitude.reset()),
    flush: () => {
      if (!sdk) return
      sdk.setTransport('beacon')
      sdk.flush()
    },
    stop: () => {
      dead = true
      queue = []
      sdk?.setOptOut(true)
    },
  }
}
