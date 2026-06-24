export type ProviderKey = 'anthropic' | 'openai' | 'google' | 'ollama-cloud' | 'minimax'

export interface ApiKeyCredentials {
  kind: 'api-key'
  apiKey: string
  baseUrl?: string
}

export interface CookieCredentials {
  kind: 'cookie'
  cookieHeader: string
}

export type ProviderCredentials = ApiKeyCredentials | CookieCredentials

export interface NormalizedSnapshot {
  providerKey: ProviderKey
  fetchedAt: number
  usagePercent: number
  resetAt: number | null
  windowDescription: string | null
  rawResponse: unknown
  error: string | null
}

export interface ProviderFetcher {
  key: ProviderKey
  displayName: string
  fetch(credentials: ProviderCredentials): Promise<NormalizedSnapshot>
  validateCredentials(credentials: ProviderCredentials): Promise<{ ok: boolean; reason?: string }>
}

const WINDOW_PRIORITY: Record<string, number> = {
  weekly: 3,
  '7-day': 3,
  '7d': 3,
  'weekly (sonnet)': 3,
  'weekly (opus)': 3,
  '5h rolling': 2,
  '5h': 2,
  'Weekly usage': 2,
  'Session usage': 2,
  'Hourly usage': 2,
  ITPM: 1,
  OTPM: 1,
  'ITPM+OTPM': 1,
  RPM: 1,
  TPM: 1,
  RPD: 1
}

export interface WindowCandidate {
  percent: number
  label: string | null
}

export function selectHeadline(windows: WindowCandidate[]): WindowCandidate {
  if (windows.length === 0) return { percent: 0, label: null }
  const clamped = windows.map((w) => ({
    percent: Math.max(0, Math.min(100, w.percent)),
    label: w.label
  }))
  const maxPercent = Math.max(...clamped.map((w) => w.percent))
  const tied = clamped.filter((w) => w.percent === maxPercent)
  if (tied.length === 0) return { percent: 0, label: null }
  if (tied.length === 1) return tied[0]!
  tied.sort((a, b) => {
    const pa = a.label ? (WINDOW_PRIORITY[a.label] ?? 0) : 0
    const pb = b.label ? (WINDOW_PRIORITY[b.label] ?? 0) : 0
    return pb - pa
  })
  return tied[0]!
}

export function errorSnapshot(
  providerKey: ProviderKey,
  error: string,
  partial?: Partial<NormalizedSnapshot>
): NormalizedSnapshot {
  return {
    providerKey,
    fetchedAt: Date.now(),
    usagePercent: 0,
    resetAt: null,
    windowDescription: null,
    rawResponse: null,
    error,
    ...partial
  }
}

declare global {
  // Cluster-safe in-process cache. The dashboard is intended to be a
  // single-process app, so a module-scoped Map would also work, but
  // pinning it to globalThis makes the assumption explicit: only one
  // Node process may serve a given cache. Multi-instance deployments
  // would need to replace this with a shared store.
  // eslint-disable-next-line no-var
  var __aiLimitsCache: Map<string, NormalizedSnapshot> | undefined
}

export function getCache(): Map<string, NormalizedSnapshot> {
  if (!globalThis.__aiLimitsCache) {
    globalThis.__aiLimitsCache = new Map()
  }
  return globalThis.__aiLimitsCache
}
