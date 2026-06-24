import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { parseRateLimitHeaders } from './probe-headers'

const OPENAI_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'x-ratelimit-remaining-requests', limitHeader: 'x-ratelimit-limit-requests' },
  { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens',   limitHeader: 'x-ratelimit-limit-tokens' }
]

export const openaiFetcher: ProviderFetcher = {
  key: 'openai',
  displayName: 'OPENAI',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'OpenAI requires an API key' }
    if (!creds.apiKey || !creds.apiKey.startsWith('sk-')) {
      return { ok: false, reason: 'Key must start with sk-' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') return errorSnapshot('openai', 'OpenAI requires an API key')
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { 'Authorization': `Bearer ${creds.apiKey}` }
      })
      if (!res.ok) {
        return errorSnapshot('openai', `OpenAI /v1/models returned ${res.status}`)
      }
      const windows = parseRateLimitHeaders(res.headers, OPENAI_HEADERS)
      const headline = selectHeadline(windows)
      return {
        providerKey: 'openai',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: null,
        windowDescription: headline.label,
        rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
        error: null
      }
    } catch (e) {
      return errorSnapshot('openai', e instanceof Error ? e.message : String(e))
    }
  }
}
