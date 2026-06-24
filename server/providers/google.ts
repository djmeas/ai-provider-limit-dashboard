import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { parseRateLimitHeaders } from './probe-headers'

const GEMINI_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'x-ratelimit-remaining', limitHeader: 'x-ratelimit-limit' }
]

export const googleFetcher: ProviderFetcher = {
  key: 'google',
  displayName: 'GEMINI',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind !== 'api-key') return { ok: false, reason: 'Gemini requires an API key' }
    if (!creds.apiKey || !creds.apiKey.startsWith('AIza')) {
      return { ok: false, reason: 'Key must start with AIza' }
    }
    return { ok: true }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind !== 'api-key') return errorSnapshot('google', 'Gemini requires an API key')
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(creds.apiKey)}`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'hi' }] }],
          generationConfig: { maxOutputTokens: 1 }
        })
      })
      if (!res.ok) {
        return errorSnapshot('google', `Gemini generateContent returned ${res.status}`)
      }
      const windows = parseRateLimitHeaders(res.headers, GEMINI_HEADERS)
      const headline = selectHeadline(windows)
      return {
        providerKey: 'google',
        fetchedAt: Date.now(),
        usagePercent: headline.percent,
        resetAt: null,
        windowDescription: headline.label,
        rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
        error: null
      }
    } catch (e) {
      return errorSnapshot('google', e instanceof Error ? e.message : String(e))
    }
  }
}