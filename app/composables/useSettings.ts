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

export function useSettings() {
  const providers = useState<PublicSetting[]>('settings-providers', () => [])
  async function load() {
    const res = await $fetch<{ providers: PublicSetting[] }>('/api/settings')
    providers.value = res.providers
  }
  return { providers, load }
}