export interface UsageBlock {
  label: string
  usedPercent: number
  resetsAt: number | null
}

const WINDOW_SIZE = 4000

function firstMatch(text: string, pattern: string, flags = 'is'): string | null {
  const re = new RegExp(pattern, flags)
  const m = re.exec(text)
  return m && m[1] ? m[1] : null
}

function windowAround(text: string, startFrom: number, stopAt: string[]): string {
  const slice = text.slice(startFrom)
  let end = WINDOW_SIZE
  for (const stop of stopAt) {
    const idx = slice.indexOf(stop)
    if (idx >= 0 && idx < end) end = idx
  }
  return slice.slice(0, end)
}

function parsePercent(text: string): number | null {
  const used = firstMatch(text, '([0-9]+(?:\\.[0-9]+)?)\\s*%\\s*used')
  if (used) return parseFloat(used)
  const width = firstMatch(text, 'width:\\s*([0-9]+(?:\\.[0-9]+)?)%')
  if (width) return parseFloat(width)
  return null
}

function parseResetIso(text: string): number | null {
  const iso = firstMatch(text, 'data-time="([^"]+)"', '')
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.getTime()
}

export function parseUsageBlocks(html: string, labels: string[]): UsageBlock[] {
  const out: UsageBlock[] = []
  for (const label of labels) {
    const idx = html.indexOf(label)
    if (idx < 0) continue
    const tail = windowAround(html, idx + label.length, labels.filter((l) => l !== label))
    const usedPercent = parsePercent(tail)
    if (usedPercent === null) continue
    out.push({
      label,
      usedPercent,
      resetsAt: parseResetIso(tail)
    })
  }
  return out
}

export function parsePlanName(html: string): string | null {
  const raw = firstMatch(html, 'Cloud Usage\\s*</span>\\s*<span[^>]*>([^<]+)</span>')
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed ? trimmed : null
}

export function looksSignedOut(html: string): boolean {
  const lower = html.toLowerCase()
  const signInHeading = lower.includes('sign in to') || lower.includes('log in to')
  const hasAuthForm = lower.includes('<form')
  const hasEmailField = lower.includes('type="email"') || lower.includes('name="email"')
  const hasPasswordField = lower.includes('type="password"') || lower.includes('name="password"')
  return signInHeading && hasAuthForm && (hasEmailField || hasPasswordField)
}

export function extractAccountEmail(html: string): string | null {
  const raw = firstMatch(html, 'id="header-email"[^>]*>([^<]+)<')
  if (!raw) return null
  const trimmed = raw.trim()
  return trimmed.includes('@') ? trimmed : null
}
