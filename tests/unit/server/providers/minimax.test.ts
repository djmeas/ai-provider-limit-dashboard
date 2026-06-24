import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { minimaxFetcher } from '../../../../server/providers/minimax'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('minimaxFetcher.validateCredentials', () => {
  it('accepts a subscription key', async () => {
    const out = await minimaxFetcher.validateCredentials({ kind: 'api-key', apiKey: 'eyJ-test' })
    expect(out.ok).toBe(true)
  })
  it('accepts a cookie header', async () => {
    const out = await minimaxFetcher.validateCredentials({ kind: 'cookie', cookieHeader: 'session=abc' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty', async () => {
    expect((await minimaxFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })).ok).toBe(false)
  })
})

describe('minimaxFetcher.fetch (cookie path)', () => {
  it('parses 5h and weekly from console HTML', async () => {
    const html = `
      <span>Cloud Usage</span><span>Plus</span>
      <span>Session usage</span><span>20% used</span><span data-time="2026-06-23T18:00:00Z"></span>
      <span>Weekly usage</span><span>45% used</span><span data-time="2026-06-29T00:00:00Z"></span>
    `
    fetchMock.mockResolvedValueOnce(new Response(html, { status: 200 }))
    const snap = await minimaxFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=abc' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(45)
    expect(snap.windowDescription).toBe('Weekly usage')
  })
})

describe('minimaxFetcher.fetch (Anthropic-compatible probe fallback)', () => {
  it('returns snapshot from anthropic-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'anthropic-ratelimit-tokens-limit': '100000',
        'anthropic-ratelimit-tokens-remaining': '25000'
      }
    }))
    const snap = await minimaxFetcher.fetch({ kind: 'api-key', apiKey: 'eyJ-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(75)
    expect(snap.windowDescription).toBe('ITPM+OTPM')
  })
})
