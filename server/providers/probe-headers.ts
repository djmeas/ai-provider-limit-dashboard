import type { WindowCandidate } from './base'

export interface HeaderSchemaEntry {
  label: string
  remainingHeader: string
  limitHeader: string
}

export function parseRateLimitHeaders(
  headers: Headers,
  schema: HeaderSchemaEntry[]
): WindowCandidate[] {
  const out: WindowCandidate[] = []
  for (const entry of schema) {
    const remaining = headers.get(entry.remainingHeader)
    const limit = headers.get(entry.limitHeader)
    if (remaining === null || limit === null) continue
    const remNum = parseFloat(remaining)
    const limNum = parseFloat(limit)
    if (!Number.isFinite(remNum) || !Number.isFinite(limNum) || limNum <= 0) continue
    const usedPercent = Math.max(0, Math.min(100, ((limNum - remNum) / limNum) * 100))
    out.push({ label: entry.label, percent: usedPercent })
  }
  return out
}
