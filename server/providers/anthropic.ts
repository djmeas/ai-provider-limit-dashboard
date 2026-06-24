import type { ProviderFetcher, ProviderCredentials, NormalizedSnapshot } from './base'
import { selectHeadline, errorSnapshot } from './base'
import { fetchAnthropicOAuthUsage, parseOAuthUsage } from './anthropic-oauth-usage'
import { parseUsageBlocks, looksSignedOut } from './html-usage-parser'
import { parseRateLimitHeaders } from './probe-headers'

const COOKIE_SETTINGS_URL = 'https://claude.ai/settings/usage'
const COOKIE_LABELS = ['Current session', 'Weekly limit', '5h limit', '7d limit', 'Session usage', 'Weekly usage']
const PROBE_URL = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_PROBE_HEADERS: Parameters<typeof parseRateLimitHeaders>[1] = [
  { label: 'RPM', remainingHeader: 'anthropic-ratelimit-requests-remaining', limitHeader: 'anthropic-ratelimit-requests-limit' },
  { label: 'TPM', remainingHeader: 'anthropic-ratelimit-tokens-remaining',   limitHeader: 'anthropic-ratelimit-tokens-limit' }
]

function isOAuthToken(apiKey: string): boolean {
  return apiKey.includes('oat')
}

export const anthropicFetcher: ProviderFetcher = {
  key: 'anthropic',
  displayName: 'CLAUDE',

  async validateCredentials(creds: ProviderCredentials) {
    if (creds.kind === 'cookie') {
      if (!creds.cookieHeader || !creds.cookieHeader.includes('=')) {
        return { ok: false, reason: 'Cookie header must contain key=value pairs' }
      }
      return { ok: true }
    }
    if (creds.kind === 'api-key') {
      if (!creds.apiKey || !creds.apiKey.startsWith('sk-ant-')) {
        return { ok: false, reason: 'Token must look like sk-ant-…' }
      }
      return { ok: true }
    }
    return { ok: false, reason: 'Unsupported credential kind' }
  },

  async fetch(creds: ProviderCredentials): Promise<NormalizedSnapshot> {
    if (creds.kind === 'cookie') {
      return fetchViaCookie(creds.cookieHeader)
    }
    if (creds.kind === 'api-key') {
      if (isOAuthToken(creds.apiKey)) {
        return fetchViaOAuth(creds.apiKey)
      }
      return fetchViaProbe(creds.apiKey)
    }
    return errorSnapshot('anthropic', 'Unsupported credential kind')
  }
}

async function fetchViaOAuth(accessToken: string): Promise<NormalizedSnapshot> {
  try {
    const usage = await fetchAnthropicOAuthUsage(accessToken)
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

async function fetchViaCookie(cookieHeader: string): Promise<NormalizedSnapshot> {
  try {
    const res = await fetch(COOKIE_SETTINGS_URL, {
      headers: {
        'cookie': cookieHeader,
        'user-agent': 'Mozilla/5.0 (compatible; ai-limits-dashboard/0.1)'
      }
    })
    if (res.status === 401 || res.status === 403) {
      return errorSnapshot('anthropic', `Auth error: ${res.status} — cookie expired?`)
    }
    if (!res.ok) {
      return errorSnapshot('anthropic', `Claude /settings/usage returned ${res.status}`)
    }
    const html = await res.text()
    if (looksSignedOut(html)) {
      return errorSnapshot('anthropic', 'Cookie expired — re-paste in settings')
    }
    const blocks = parseUsageBlocks(html, COOKIE_LABELS)
    if (blocks.length === 0) {
      return errorSnapshot('anthropic', 'No usage data in page — Claude HTML may have changed')
    }
    const headline = blocks.reduce((acc, b) => (b.usedPercent > acc.usedPercent ? b : acc))
    return {
      providerKey: 'anthropic',
      fetchedAt: Date.now(),
      usagePercent: headline.usedPercent,
      resetAt: headline.resetsAt,
      windowDescription: headline.label,
      rawResponse: { blocks, htmlSnippet: html.slice(0, 2000) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('anthropic', e instanceof Error ? e.message : String(e))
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
        model: 'claude-3-5-haiku-20241022',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'ping' }]
      })
    })
    if (!res.ok && res.status !== 429) {
      return errorSnapshot('anthropic', `Anthropic probe returned ${res.status}`)
    }
    const windows = parseRateLimitHeaders(res.headers, ANTHROPIC_PROBE_HEADERS)
    if (windows.length === 0) {
      return {
        providerKey: 'anthropic',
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
      providerKey: 'anthropic',
      fetchedAt: Date.now(),
      usagePercent: headline.percent,
      resetAt: null,
      windowDescription: headline.label,
      rawResponse: { headers: Object.fromEntries(res.headers.entries()) },
      error: null
    }
  } catch (e) {
    return errorSnapshot('anthropic', e instanceof Error ? e.message : String(e))
  }
}
