import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import UsageBar from '../../../../app/components/UsageBar.vue'

describe('UsageBar', () => {
  it('uses ok class when remaining > yellow threshold', () => {
    const w = mount(UsageBar, { props: { percent: 30, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    const bar = w.find('[data-severity]')
    expect(bar.attributes('data-severity')).toBe('ok')
  })
  it('uses warn class when red <= remaining <= yellow', () => {
    const w = mount(UsageBar, { props: { percent: 80, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    expect(w.find('[data-severity]').attributes('data-severity')).toBe('warn')
  })
  it('uses crit class when remaining < red threshold', () => {
    const w = mount(UsageBar, { props: { percent: 92, label: '5h rolling', thresholdYellow: 25, thresholdRed: 10 } })
    expect(w.find('[data-severity]').attributes('data-severity')).toBe('crit')
  })
})
