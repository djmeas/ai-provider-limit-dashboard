import { describe, it, expect } from 'vitest'
import { parseOAuthUsage } from '../../../../server/providers/anthropic-oauth-usage'

describe('parseOAuthUsage', () => {
  it('extracts 5h and 7-day windows', () => {
    const json = {
      five_hour: { utilization: 0.42, resets_at: '2026-06-23T18:00:00Z' },
      seven_day: { utilization: 0.31, resets_at: '2026-06-29T00:00:00Z' },
      seven_day_opus: null,
      seven_day_sonnet: { utilization: 0.18, resets_at: '2026-06-29T00:00:00Z' }
    }
    const windows = parseOAuthUsage(json)
    expect(windows.length).toBe(3)
    expect(windows.find((w) => w.label === '5h rolling')?.percent).toBe(42)
    expect(windows.find((w) => w.label === 'weekly')?.percent).toBe(31)
  })

  it('handles missing windows gracefully', () => {
    const windows = parseOAuthUsage({})
    expect(windows).toHaveLength(0)
  })

  it('skips windows with null utilization', () => {
    const windows = parseOAuthUsage({
      five_hour: { utilization: null, resets_at: null },
      seven_day: { utilization: 0.5, resets_at: '2026-06-29T00:00:00Z' }
    })
    expect(windows.length).toBe(1)
    expect(windows[0].label).toBe('weekly')
  })
})
