import type { ProviderKey } from '~~/server/providers/base'

interface PublicSetting {
  providerKey: ProviderKey
  enabled: boolean
  displayName: string | null
  thresholdYellow: number
  thresholdRed: number
  pollIntervalSeconds: number
  sortOrder: number
  hasCredentials: boolean
  credentialsKind: 'api-key' | 'cookie' | null
  updatedAt: number
}

interface DraftProvider extends PublicSetting {
  credentialsInput: string
}

export function useSettings() {
  const providers = useState<PublicSetting[]>('settings-providers', () => [])
  const drafts = useState<Record<string, DraftProvider>>('settings-drafts', () => ({}))
  const lastTestResult = useState<Record<string, { ok: boolean; reason?: string } | null>>('settings-test', () => ({}))
  const hasChanges = useState<boolean>('settings-has-changes', () => false)

  function markDirty() {
    hasChanges.value = true
  }

  async function load() {
    const res = await $fetch<{ providers: PublicSetting[] }>('/api/settings')
    providers.value = res.providers
    for (const p of res.providers) {
      drafts.value[p.providerKey] = { ...p, credentialsInput: '' }
    }
    hasChanges.value = false
  }

  async function save() {
    const body = {
      providers: Object.values(drafts.value).map((d) => ({
        providerKey: d.providerKey,
        enabled: d.enabled,
        displayName: d.displayName,
        credentials: d.credentialsInput ? (d.credentialsKind === 'cookie'
          ? { kind: 'cookie', cookieHeader: d.credentialsInput }
          : { kind: 'api-key', apiKey: d.credentialsInput }) : undefined,
        thresholdYellow: d.thresholdYellow,
        thresholdRed: d.thresholdRed,
        pollIntervalSeconds: d.pollIntervalSeconds,
        sortOrder: d.sortOrder
      }))
    }
    await $fetch('/api/settings', { method: 'PUT', body })
    await load()
  }

  async function testConnection(key: ProviderKey) {
    try {
      await $fetch(`/api/providers/${key}/refresh`, { method: 'POST' })
      lastTestResult.value[key] = { ok: true }
    } catch (e) {
      lastTestResult.value[key] = { ok: false, reason: e instanceof Error ? e.message : String(e) }
    }
  }

  return { providers, drafts, lastTestResult, hasChanges, markDirty, load, save, testConnection }
}
