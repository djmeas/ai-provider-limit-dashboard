import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { openaiFetcher } from '../../../../server/providers/openai'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('openaiFetcher.validateCredentials', () => {
  it('accepts an sk-… key', async () => {
    const out = await openaiFetcher.validateCredentials({ kind: 'api-key', apiKey: 'sk-test-123' })
    expect(out.ok).toBe(true)
  })
  it('rejects empty key', async () => {
    const out = await openaiFetcher.validateCredentials({ kind: 'api-key', apiKey: '' })
    expect(out.ok).toBe(false)
  })
})

describe('openaiFetcher.fetch (probe headers)', () => {
  it('returns normalized snapshot from x-ratelimit-* headers', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', {
      status: 200,
      headers: {
        'x-ratelimit-limit-tokens': '150000',
        'x-ratelimit-remaining-tokens': '15000',
        'x-ratelimit-limit-requests': '60',
        'x-ratelimit-remaining-requests': '12'
      }
    }))
    const snap = await openaiFetcher.fetch({ kind: 'api-key', apiKey: 'sk-test' })
    expect(snap.error).toBeNull()
    expect(snap.usagePercent).toBe(90)
    expect(snap.windowDescription).toBe('TPM')
  })

  it('reports error on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
    const snap = await openaiFetcher.fetch({ kind: 'api-key', apiKey: 'bad' })
    expect(snap.error).toContain('401')
  })
})
