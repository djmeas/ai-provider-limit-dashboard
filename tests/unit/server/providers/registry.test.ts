import { describe, it, expect } from 'vitest'
import { ALL_PROVIDERS, getFetcher, PROVIDER_DISPLAY_ORDER } from '../../../../server/providers/registry'

describe('registry', () => {
  it('contains all five providers', () => {
    expect(ALL_PROVIDERS.map((p) => p.key).sort()).toEqual(
      ['anthropic', 'google', 'minimax', 'ollama-cloud', 'openai'].sort()
    )
  })

  it('getFetcher returns the right fetcher by key', () => {
    expect(getFetcher('anthropic').displayName).toBe('CLAUDE')
    expect(getFetcher('openai').displayName).toBe('OPENAI')
    expect(getFetcher('google').displayName).toBe('GEMINI')
    expect(getFetcher('ollama-cloud').displayName).toBe('OLLAMA')
    expect(getFetcher('minimax').displayName).toBe('MINIMAX')
  })

  it('throws on unknown provider', () => {
    expect(() => getFetcher('nope' as never)).toThrow()
  })

  it('PROVIDER_DISPLAY_ORDER includes all keys', () => {
    expect(new Set(PROVIDER_DISPLAY_ORDER)).toEqual(new Set(ALL_PROVIDERS.map((p) => p.key)))
  })
})