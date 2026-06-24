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
  it('rejects empty token', async () => {
    const out = await anthropicFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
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
    const snap = await anthropicFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('401')
    expect(snap.usagePercent).toBe(0)
  })
})
