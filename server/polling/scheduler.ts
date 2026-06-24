import type { ProviderFetcher, ProviderKey, NormalizedSnapshot, ProviderCredentials } from '../providers/base'

export interface EnabledProviderRow {
  providerKey: ProviderKey
  credentials: string
  pollIntervalSeconds: number
}

export interface PollCycleDeps {
  enabledProviders: EnabledProviderRow[]
  fetchers: Map<ProviderKey, ProviderFetcher>
  decrypt: (payload: string) => Promise<string>
  upsertSnapshot: (snapshot: NormalizedSnapshot) => Promise<void>
  staggerMs?: number
  now?: () => number
  lastPolledAt?: Map<ProviderKey, number>
}

export async function runOnePollCycle(deps: PollCycleDeps): Promise<void> {
  const stagger = deps.staggerMs ?? 1200
  const now = deps.now ?? Date.now
  const lastPolled = deps.lastPolledAt ?? new Map<ProviderKey, number>()
  for (const row of deps.enabledProviders) {
    const intervalMs = Math.max(0, row.pollIntervalSeconds) * 1000
    const last = lastPolled.get(row.providerKey) ?? 0
    if (last > 0 && now() - last < intervalMs) continue
    const fetcher = deps.fetchers.get(row.providerKey)
    if (!fetcher) continue
    let snapshot: NormalizedSnapshot
    try {
      const plain = await deps.decrypt(row.credentials)
      const creds = JSON.parse(plain) as ProviderCredentials
      snapshot = await fetcher.fetch(creds)
    } catch (e) {
      snapshot = {
        providerKey: row.providerKey,
        fetchedAt: now(),
        usagePercent: 0,
        resetAt: null,
        windowDescription: null,
        rawResponse: null,
        error: e instanceof Error ? e.message : String(e)
      }
    }
    await deps.upsertSnapshot(snapshot)
    lastPolled.set(row.providerKey, now())
    if (stagger > 0) await sleep(stagger)
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function startScheduler(opts: {
  getEnabledProviders: () => Promise<EnabledProviderRow[]>
  fetchers: Map<ProviderKey, ProviderFetcher>
  decrypt: (payload: string) => Promise<string>
  upsertSnapshot: (snapshot: NormalizedSnapshot) => Promise<void>
}): { stop: () => void } {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | null = null
  const lastPolledAt = new Map<ProviderKey, number>()

  const tick = async () => {
    if (stopped) return
    try {
      const enabled = await opts.getEnabledProviders()
      await runOnePollCycle({
        enabledProviders: enabled,
        fetchers: opts.fetchers,
        decrypt: opts.decrypt,
        upsertSnapshot: opts.upsertSnapshot,
        lastPolledAt
      })
    } catch (e) {
      console.error('[polling] cycle error', e instanceof Error ? e.message : String(e))
    }
    if (!stopped) {
      timer = setTimeout(tick, 5 * 60 * 1000)
    }
  }

  timer = setTimeout(tick, 5_000)

  return {
    stop() {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }
}