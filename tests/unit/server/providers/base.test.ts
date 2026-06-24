import { describe, it, expect } from 'vitest'
import { selectHeadline } from '../../../../server/providers/base'

describe('selectHeadline', () => {
  it('returns the highest-percent window as headline', () => {
    const out = selectHeadline([
      { percent: 30, label: '5h rolling' },
      { percent: 60, label: 'weekly' },
      { percent: 12, label: 'RPM' }
    ])
    expect(out.percent).toBe(60)
    expect(out.label).toBe('weekly')
  })

  it('prefers the longer window label on a tie', () => {
    const out = selectHeadline([
      { percent: 50, label: '5h rolling' },
      { percent: 50, label: 'weekly' },
      { percent: 50, label: 'RPM' }
    ])
    expect(out.label).toBe('weekly')
  })

  it('returns percent=0 and label=null when no windows provided', () => {
    const out = selectHeadline([])
    expect(out.percent).toBe(0)
    expect(out.label).toBeNull()
  })

  it('clamps percent to 0..100', () => {
    const out = selectHeadline([{ percent: 150, label: '5h rolling' }])
    expect(out.percent).toBe(100)
  })
})
