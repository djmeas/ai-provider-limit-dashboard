import { describe, it, expect } from 'vitest'
import {
  parseUsageBlocks,
  parsePlanName,
  looksSignedOut,
  extractAccountEmail
} from '../../../../server/providers/html-usage-parser'

describe('parseUsageBlocks', () => {
  it('extracts percent used from label block', () => {
    const html = `
      <div>
        <span>Cloud Usage</span>
        <span>Plus</span>
      </div>
      <div>
        <span>Session usage</span>
        <div class="bar"><div style="width: 35%"></div><span>35% used</span></div>
        <span data-time="2026-06-23T18:00:00Z"></span>
      </div>
      <div>
        <span>Weekly usage</span>
        <span>62% used</span>
        <span data-time="2026-06-29T00:00:00Z"></span>
      </div>
    `
    const blocks = parseUsageBlocks(html, ['Session usage', 'Hourly usage', 'Weekly usage'])
    expect(blocks.length).toBe(2)
    expect(blocks[0].label).toBe('Session usage')
    expect(blocks[0].usedPercent).toBe(35)
    expect(blocks[1].label).toBe('Weekly usage')
    expect(blocks[1].usedPercent).toBe(62)
  })

  it('falls back to width:N% when no "used" text', () => {
    const html = `<span>Session usage</span><div style="width: 80%"></div>`
    const [block] = parseUsageBlocks(html, ['Session usage'])
    expect(block.usedPercent).toBe(80)
  })
})

describe('parsePlanName', () => {
  it('reads plan name from "Cloud Usage" sibling span', () => {
    const html = `<span>Cloud Usage</span><span>Plus</span>`
    expect(parsePlanName(html)).toBe('Plus')
  })
  it('returns null when missing', () => {
    expect(parsePlanName('<span>Cloud Usage</span>')).toBeNull()
  })
})

describe('looksSignedOut', () => {
  it('detects sign-in form', () => {
    expect(looksSignedOut('<h1>Sign in to Ollama</h1><form><input type="email"><input type="password"></form>')).toBe(true)
  })
  it('detects signed-in page', () => {
    expect(looksSignedOut('<div>Cloud Usage</div>')).toBe(false)
  })
})

describe('extractAccountEmail', () => {
  it('reads email from header-email id', () => {
    expect(extractAccountEmail('<span id="header-email">user@example.com</span>')).toBe('user@example.com')
  })
  it('returns null when missing or not an email', () => {
    expect(extractAccountEmail('<span id="header-email">nope</span>')).toBeNull()
    expect(extractAccountEmail('<span>no header</span>')).toBeNull()
  })
})
