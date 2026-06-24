import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { fetchAnthropicOAuthUsage, parseOAuthUsage } from './anthropic-oauth-usage'

export const anthropicFetcher: ProviderFetcher = {
  key: 'anthropic',
  displayName: 'CLAUDE',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'Anthropic requires an OAuth token' }
    if (!creds.apiKey || !creds.apiKey.startsWith('sk-ant-')) {
      return { ok: false, reason: 'Token must look like sk-ant-…' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') {
      return errorSnapshot('anthropic', 'Anthropic requires an OAuth token in this MVP')
    }
    try {
      const usage = await fetchAnthropicOAuthUsage(creds.apiKey)
      const fullWindows = parseOAuthUsage(usage)
      const headline = selectHeadline(fullWindows.map((w) => ({ percent: w.percent, label: w.label })))
      const matched = fullWindows.find((w) => w.label === headline.label)
      return {
        providerKey: 'anthropic',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: matched?.resetsAt ?? null,
        windowDescription: headline.label,
        rawResponse: usage,
        error: null
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return errorSnapshot('anthropic', message)
    }
  }
}
