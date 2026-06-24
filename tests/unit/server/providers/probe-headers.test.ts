import { describe, it, expect } from 'vitest'
import { parseRateLimitHeaders } from '../../../../server/providers/probe-headers'

function headersFromObject(obj: Record<string, string>): Headers {
  const h = new Headers()
  for (const [k, v] of Object.entries(obj)) h.set(k, v)
  return h
}

describe('parseRateLimitHeaders', () => {
  it('parses OpenAI x-ratelimit-* headers', () => {
    const h = headersFromObject({
      'x-ratelimit-limit-tokens': '150000',
      'x-ratelimit-remaining-tokens': '15000',
      'x-ratelimit-limit-requests': '60',
      'x-ratelimit-remaining-requests': '12'
    })
    const out = parseRateLimitHeaders(h, [
      { label: 'RPM', remainingHeader: 'x-ratelimit-remaining-requests', limitHeader: 'x-ratelimit-limit-requests' },
      { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens', limitHeader: 'x-ratelimit-limit-tokens' }
    ])
    expect(out).toHaveLength(2)
    const tpm = out.find((w) => w.label === 'TPM')!
    expect(tpm.percent).toBe(90)
  })

  it('skips headers that are missing', () => {
    const h = headersFromObject({ 'x-ratelimit-limit-tokens': '1000' })
    const out = parseRateLimitHeaders(h, [
      { label: 'TPM', remainingHeader: 'x-ratelimit-remaining-tokens', limitHeader: 'x-ratelimit-limit-tokens' }
    ])
    expect(out).toHaveLength(0)
  })

  it('parses Anthropic anthropic-ratelimit-tokens-* headers', () => {
    const h = headersFromObject({
      'anthropic-ratelimit-tokens-limit': '50000',
      'anthropic-ratelimit-tokens-remaining': '10000'
    })
    const out = parseRateLimitHeaders(h, [
      { label: 'ITPM+OTPM', remainingHeader: 'anthropic-ratelimit-tokens-remaining', limitHeader: 'anthropic-ratelimit-tokens-limit' }
    ])
    expect(out[0].percent).toBe(80)
  })
})
