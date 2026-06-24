import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { googleFetcher } from '../../../../server/providers/google'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('googleFetcher.validateCredentials', () => {
  it('accepts an AIza… key', async () => {
    const out = await googleFetcher.validateCredentials({ kind: 'api-key', apiKey: 'AIzaSyD-test' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty', async () => {
    const out = await googleFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
})

describe('googleFetcher.fetch (probe)', () => {
  it('returns snapshot from x-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'x-ratelimit-limit': '60',
        'x-ratelimit-remaining': '6'
      }
    }))
    const snap = await googleFetcher.fetch({ kind: 'api-key', apiKey: 'AIzaSyD-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(90)
  })

  it('reports error on 403', async () => {
    fetchMock.mockResolvedValueOnce(new Response('forbidden', { status: 403 }))
    const snap = await googleFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('403')
  })
})