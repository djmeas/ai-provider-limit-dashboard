import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { errorSnapshot } from './base'
import { parseUsageBlocks, parsePlanName, looksSignedOut, extractAccountEmail } from './html-usage-parser'

const SETTINGS_URL = 'https://ollama.com/settings'
const TAGS_URL = 'https://ollama.com/api/tags'
const LABELS = ['Session usage', 'Hourly usage', 'Weekly usage']

export const ollamaCloudFetcher: ProviderFetcher = {
  key: 'ollama-cloud',
  displayName: 'OLLAMA',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind === 'cookie') {
      if (!creds.cookieHeader || !creds.cookieHeader.includes('=')) {
        return { ok: false, reason: 'Cookie header must contain key=value pairs' }
      }
      return { ok: true }
    }
    if (creds.kind === 'api-key') {
      if (!creds.apiKey) return { ok: false, reason: 'API key required' }
      return { ok: true }
    }
    return { ok: false, reason: 'Unsupported credential kind' }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind === 'cookie') {
      try {
        const res = await fetch(SETTINGS_URL, {
          headers: {
            'cookie': creds.cookieHeader,
            'user-agent': 'Mozilla/5.0 (compatible; ai-limits-dashboard/0.1)'
          }
        })
        if (res.status === 401 || res.status === 403) {
          return errorSnapshot('ollama-cloud', `Auth error: ${res.status} — cookie expired?`)
        }
        if (!res.ok) {
          return errorSnapshot('ollama-cloud', `Ollama /settings returned ${res.status}`)
        }
        const html = await res.text()
        if (looksSignedOut(html)) {
          return errorSnapshot('ollama-cloud', 'Cookie expired — re-paste in settings')
        }
        const blocks = parseUsageBlocks(html, LABELS)
        if (blocks.length === 0) {
          return errorSnapshot('ollama-cloud', 'No usage data in page — Ollama HTML may have changed')
        }
        const plan = parsePlanName(html)
        const email = extractAccountEmail(html)
        const headline = blocks.reduce((acc, b) => (b.usedPercent > acc.usedPercent ? b : acc))
        return {
          providerKey: 'ollama-cloud',
          fetchedAt: Date.now(),
          usagePercent: headline.usedPercent,
          resetAt: headline.resetsAt,
          windowDescription: headline.label,
          rawResponse: { plan, email, blocks, htmlSnippet: html.slice(0, 2000) },
          error: null
        }
      } catch (e) {
        return errorSnapshot('ollama-cloud', e instanceof Error ? e.message : String(e))
      }
    }

    if (creds.kind === 'api-key') {
      try {
        const res = await fetch(TAGS_URL, {
          headers: { 'Authorization': `Bearer ${creds.apiKey}` }
        })
        if (!res.ok) {
          return errorSnapshot('ollama-cloud', `Ollama /api/tags returned ${res.status}`)
        }
        const json = await res.json() as { models: unknown[] }
        return {
          providerKey: 'ollama-cloud',
          fetchedAt: Date.now(),
          usagePercent: 0,
          resetAt: null,
          windowDescription: `${json.models.length} cloud models available`,
          rawResponse: { modelCount: json.models.length },
          error: null
        }
      } catch (e) {
        return errorSnapshot('ollama-cloud', e instanceof Error ? e.message : String(e))
      }
    }

    return errorSnapshot('ollama-cloud', 'Unsupported credential kind')
  }
}
