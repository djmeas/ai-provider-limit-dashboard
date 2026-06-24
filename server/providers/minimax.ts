import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { errorSnapshot } from './base'
import { parseUsageBlocks, parsePlanName, looksSignedOut, extractAccountEmail } from './html-usage-parser'
import { parseRateLimitHeaders } from './probe-headers'

const PROBE_URL = 'https://api.minimax.io/anthropic/v1/messages'
const ANTHROPIC_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'anthropic-ratelimit-requests-remaining', limitHeader: 'anthropic-ratelimit-requests-limit' },
  { label: 'ITPM+OTPM', remainingHeader: 'anthropic-ratelimit-tokens-remaining', limitHeader: 'anthropic-ratelimit-tokens-limit' }
]
const LABELS = ['Session usage', 'Hourly usage', 'Weekly usage']

export const minimaxFetcher: ProviderFetcher = {
  key: 'minimax',
  displayName: 'MINIMAX',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind === 'cookie') {
      return creds.cookieHeader && creds.cookieHeader.includes('=')
        ? { ok: true }
        : { ok: false, reason: 'Cookie header must contain key=value pairs' }
    }
    if (creds.kind === 'api-key') {
      return creds.apiKey ? { ok: true } : { ok: false, reason: 'Subscription key required' }
    }
    return { ok: false, reason: 'Unsupported credential kind' }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind === 'cookie') {
      return fetchViaCookie(creds.cookieHeader)
    }
    if (creds.kind === 'api-key') {
      return fetchViaProbe(creds.apiKey)
    }
    return errorSnapshot('minimax', 'Unsupported credential kind')
  }
}

async function fetchViaCookie(cookieHeader: string): Promise<NormalizedSnapshot> {
  try {
    const res = await fetch('https://platform.minimax.io/user-center/payment/token-plan', {
      headers: {
        'cookie': cookieHeader,
        'user-agent': 'Mozilla/5.0 (compatible; ai-limits-dashboard/0.1)'
      }
    })
    if (res.status === 401 || res.status === 403) {
      return errorSnapshot('minimax', `Auth error: ${res.status} — cookie expired?`)
    }
    if (!res.ok) {
      return errorSnapshot('minimax', `MiniMax console returned ${res.status}`)
    }
    const html = await res.text()
    if (looksSignedOut(html)) {
      return errorSnapshot('minimax', 'Cookie expired — re-paste in settings')
    }
    const blocks = parseUsageBlocks(html, LABELS)
    if (blocks.length === 0) {
      return errorSnapshot('minimax', 'No usage data found — MiniMax HTML may have changed')
    }
    const plan = parsePlanName(html)
    const email = extractAccountEmail(html)
    const headline = blocks.reduce((acc, b) => (b.usedPercent > acc.usedPercent ? b : acc))
    return {
      providerKey: 'minimax',
      fetchedAt: Date.now(),
      usagePercent: headline.usedPercent,
      resetAt: headline.resetsAt,
      windowDescription: headline.label,
      rawResponse: { plan, email, blocks, htmlSnippet: html.slice(0, 2000) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('minimax', e instanceof Error ? e.message : String(e))
  }
}

async function fetchViaProbe(apiKey: string): Promise<NormalizedSnapshot> {
  try {
    const res = await fetch(PROBE_URL, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'MiniMax-M3',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }]
      })
    })
    if (!res.ok && res.status !== 429) {
      return errorSnapshot('minimax', `MiniMax probe returned ${res.status}`)
    }
    const windows = parseRateLimitHeaders(res.headers, ANTHROPIC_HEADERS)
    if (windows.length === 0) {
      return {
        providerKey: 'minimax',
        fetchedAt: Date.now(),
        usagePercent: 0,
        resetAt: null,
        windowDescription: 'connected (no rate-limit headers)',
        rawResponse: { status: res.status },
        error: null
      }
    }
    const headline = windows.reduce((acc, w) => (w.percent > acc.percent ? w : acc))
    return {
      providerKey: 'minimax',
      fetchedAt: Date.now(),
      usagePercent: headline.percent,
      resetAt: null,
      windowDescription: headline.label,
      rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('minimax', e instanceof Error ? e.message : String(e))
  }
}
