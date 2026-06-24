import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { anthropicFetcher } from '../../../../server/providers/anthropic'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('anthropicFetcher.validateCredentials', () => {
  it('accepts an OAuth token', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: 'sk-ant-oat01-test' })
    expect(out.ok).toBe(true)
  })
  it('accepts a standard API key', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: 'sk-ant-api03-test' })
    expect(out.ok).toBe(true)
  })
  it('accepts a cookie header', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'cookie', cookieHeader: 'sessionKey=abc' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty token', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
  it('rejects empty cookie', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'cookie', cookieHeader: '' })
    expect(out.ok).toBe(false)
  })
})

describe('anthropicFetcher.fetch (OAuth path)', () => {
  it('returns normalized snapshot from OAuth usage response', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      five_hour: { utilization: 0.42, resets_at: '2026-06-23T18:00:00Z' },
      seven_day: { utilization: 0.31, resets_at: '2026-06-29T00:00:00Z' }
    }), { status: 200 }))

    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'sk-ant-oat01-test' })

    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(42)
    expect(snap.windowDescription).toBe('5h rolling')
    expect(snap.resetAt).toBe(new Date('2026-06-23T18:00:00Z').getTime())
  })

  it('reports error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'sk-ant-oat01-bad' })
    expect(snap.error).toContain('401')
    expect(snap.usagePercent).toBe(0)
  })
})

describe('anthropicFetcher.fetch (cookie path)', () => {
  it('parses session and weekly percentages from claude.ai settings HTML', async () => {
    const html = `
      <span>Current session</span><div style="width: 28%"></div><span>28% used</span><span data-time="2026-06-23T18:00:00Z"></span>
      <span>Weekly limit</span><span>55% used</span><span data-time="2026-06-29T00:00:00Z"></span>
    `
    fetchMock.mockResolvedValueOnce(new Response(html, { status: 200 }))
    const snap = await anthropicFetcher.fetch({ kind: 'cookie', cookieHeader: 'sessionKey=abc123' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(55)
    expect(snap.windowDescription).toBe('Weekly limit')
    expect(snap.resetAt).toBe(new Date('2026-06-29T00:00:00Z').getTime())
  })

  it('returns auth error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await anthropicFetcher.fetch({ kind: 'cookie', cookieHeader: 'sessionKey=bad' })
    expect(snap.error).toMatch(/auth|401/i)
  })

  it('errors when no usage blocks are found', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html><body>nothing</body></html>', { status: 200 }))
    const snap = await anthropicFetcher.fetch({ kind: 'cookie', cookieHeader: 'sessionKey=abc' })
    expect(snap.error).toMatch(/no usage data/i)
  })
})

describe('anthropicFetcher.fetch (probe path)', () => {
  it('reads anthropic-ratelimit headers from a probe POST', async () => {
    const headers = new Headers({
      'anthropic-ratelimit-requests-remaining': '80',
      'anthropic-ratelimit-requests-limit': '100',
      'anthropic-ratelimit-tokens-remaining': '9000',
      'anthropic-ratelimit-tokens-limit': '10000'
    })
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200, headers }))
    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'sk-ant-api03-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(20)
    expect(snap.windowDescription).toBe('RPM')
  })

  it('reports no-rate-limit-headers when response is missing them', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200, headers: new Headers() }))
    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'sk-ant-api03-test' })
    expect(snap.error).toBeNull()
    expect(snap.windowDescription).toMatch(/no rate-limit headers/i)
  })
})
