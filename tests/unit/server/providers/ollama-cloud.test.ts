import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ollamaCloudFetcher } from '../../../../server/providers/ollama-cloud'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ollamaCloudFetcher.validateCredentials', () => {
  it('accepts a non-empty cookie header', async () => {
    const out = await ollamaCloudFetcher.validateCredentials({ kind: 'cookie', cookieHeader: 'session=abc123' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty cookie', async () => {
    const out = await ollamaCloudFetcher.validateCredentials({ kind: 'cookie', cookieHeader: '' })
    expect(out.ok).toBe(false)
  })
})

describe('ollamaCloudFetcher.fetch (cookie path)', () => {
  it('parses session and weekly percentages from /settings HTML', async () => {
    const html = `
      <span>Cloud Usage</span><span>Plus</span>
      <span>Session usage</span><div style="width: 35%"></div><span>35% used</span><span data-time="2026-06-23T18:00:00Z"></span>
      <span>Weekly usage</span><span>62% used</span><span data-time="2026-06-29T00:00:00Z"></span>
    `
    fetchMock.mockResolvedValueOnce(new Response(html, { status: 200 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=abc123' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(62)
    expect(snap.windowDescription).toBe('Weekly usage')
  })

  it('returns auth error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'cookie', cookieHeader: 'session=bad' })
    expect(snap.error).toMatch(/auth|401/i)
  })
})

describe('ollamaCloudFetcher.fetch (API key fallback)', () => {
  it('reports model count when no cookie path available', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ models: [{}, {}, {}] }), { status: 200 }))
    const snap = await ollamaCloudFetcher.fetch({ kind: 'api-key', apiKey: 'ollama-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(0)
    expect(snap.windowDescription).toContain('models')
  })
})
