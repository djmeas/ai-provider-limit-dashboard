import { describe, it, expect, vi, beforeEach } from 'vitest'
import { runOnePollCycle } from '../../../../server/polling/scheduler'
import type { ProviderFetcher, NormalizedSnapshot } from '../../../server/providers/base'

const fakeFetcher: ProviderFetcher = {
  key: 'anthropic',
  displayName: 'CLAUDE',
  validateCredentials: vi.fn(async () => ({ ok: true })),
  fetch: vi.fn(async (): Promise<NormalizedSnapshot> => ({
    providerKey: 'anthropic',
    fetchedAt: 1700000000000,
    usagePercent: 42,
    resetAt: null,
    windowDescription: '5h rolling',
    rawResponse: null,
    error: null
  }))
}

const upsertMock = vi.fn(async () => undefined)

describe('runOnePollCycle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('decrypts credentials, fetches, and upserts for each enabled provider', async () => {
    const decrypt = vi.fn(async (_: string) => JSON.stringify({ kind: 'api-key', apiKey: 'sk-test' }))
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'encrypted-blob', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', fakeFetcher]]),
      decrypt,
      upsertSnapshot: upsertMock,
      staggerMs: 0
    })
    expect(decrypt).toHaveBeenCalledWith('encrypted-blob')
    expect(fakeFetcher.fetch).toHaveBeenCalledOnce()
    expect(upsertMock).toHaveBeenCalledOnce()
    expect(upsertMock.mock.calls[0][0]).toMatchObject({
      providerKey: 'anthropic',
      usagePercent: 42,
      windowDescription: '5h rolling'
    })
  })

  it('upserts an error snapshot when fetch throws', async () => {
    const brokenFetcher: ProviderFetcher = {
      ...fakeFetcher,
      fetch: vi.fn(async () => { throw new Error('boom') })
    }
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'enc', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', brokenFetcher]]),
      decrypt: async () => '{"kind":"api-key","apiKey":"x"}',
      upsertSnapshot: upsertMock,
      staggerMs: 0
    })
    expect(upsertMock.mock.calls[0][0]).toMatchObject({
      providerKey: 'anthropic',
      error: expect.stringContaining('boom')
    })
  })

  it('skips providers whose pollIntervalSeconds has not elapsed', async () => {
    const fetchSpy = vi.fn(fakeFetcher.fetch)
    const fetcher: ProviderFetcher = { ...fakeFetcher, fetch: fetchSpy }
    const lastPolledAt = new Map([['anthropic', 1_000_000_000_000]])
    const now = vi.fn(() => 1_000_000_000_000 + 60_000)
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'enc', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', fetcher]]),
      decrypt: async () => '{"kind":"api-key","apiKey":"x"}',
      upsertSnapshot: upsertMock,
      staggerMs: 0,
      now,
      lastPolledAt
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(upsertMock).not.toHaveBeenCalled()
  })

  it('polls again once pollIntervalSeconds has elapsed', async () => {
    const fetchSpy = vi.fn(fakeFetcher.fetch)
    const fetcher: ProviderFetcher = { ...fakeFetcher, fetch: fetchSpy }
    const lastPolledAt = new Map([['anthropic', 1_000_000_000_000]])
    const now = vi.fn(() => 1_000_000_000_000 + (301 * 1000))
    await runOnePollCycle({
      enabledProviders: [{ providerKey: 'anthropic', credentials: 'enc', pollIntervalSeconds: 300 }],
      fetchers: new Map([['anthropic', fetcher]]),
      decrypt: async () => '{"kind":"api-key","apiKey":"x"}',
      upsertSnapshot: upsertMock,
      staggerMs: 0,
      now,
      lastPolledAt
    })
    expect(fetchSpy).toHaveBeenCalledOnce()
    expect(upsertMock).toHaveBeenCalledOnce()
  })
})