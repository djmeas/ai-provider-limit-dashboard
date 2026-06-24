import type { ProviderFetcher, ProviderKey } from './base'
import { anthropicFetcher } from './anthropic'
import { openaiFetcher } from './openai'
import { googleFetcher } from './google'
import { ollamaCloudFetcher } from './ollama-cloud'
import { minimaxFetcher } from './minimax'

export const ALL_PROVIDERS: readonly ProviderFetcher[] = [
  anthropicFetcher,
  openaiFetcher,
  googleFetcher,
  ollamaCloudFetcher,
  minimaxFetcher
] as const

export const PROVIDER_DISPLAY_ORDER: readonly ProviderKey[] = [
  'anthropic',
  'openai',
  'google',
  'ollama-cloud',
  'minimax'
] as const

const BY_KEY = new Map<ProviderKey, ProviderFetcher>(ALL_PROVIDERS.map((p) => [p.key, p]))

export function getFetcher(key: ProviderKey): ProviderFetcher {
  const f = BY_KEY.get(key)
  if (!f) throw new Error(`Unknown provider key: ${key}`)
  return f
}