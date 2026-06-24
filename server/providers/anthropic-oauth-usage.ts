interface OAuthWindow {
  utilization: number | null
  resets_at: string | null
}

export interface OAuthUsageResponse {
  five_hour?: OAuthWindow | null
  seven_day?: OAuthWindow | null
  seven_day_opus?: OAuthWindow | null
  seven_day_sonnet?: OAuthWindow | null
  seven_day_oauth_apps?: OAuthWindow | null
}

function windowFromUtilization(utilization: number | null | undefined): number | null {
  if (utilization === null || utilization === undefined) return null
  if (!Number.isFinite(utilization)) return null
  return Math.max(0, Math.min(100, utilization * 100))
}

function resetsAt(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? null : t
}

export function parseOAuthUsage(json: unknown): Array<{ label: string; percent: number; resetsAt: number | null }> {
  const r = (json ?? {}) as OAuthUsageResponse
  const out: Array<{ label: string; percent: number; resetsAt: number | null }> = []

  const fiveHourPct = windowFromUtilization(r.five_hour?.utilization)
  if (fiveHourPct !== null) {
    out.push({ label: '5h rolling', percent: fiveHourPct, resetsAt: resetsAt(r.five_hour?.resets_at) })
  }
  const weeklyPct = windowFromUtilization(r.seven_day?.utilization)
  if (weeklyPct !== null) {
    out.push({ label: 'weekly', percent: weeklyPct, resetsAt: resetsAt(r.seven_day?.resets_at) })
  }
  const sonnetPct = windowFromUtilization(r.seven_day_sonnet?.utilization)
  if (sonnetPct !== null) {
    out.push({ label: 'weekly (sonnet)', percent: sonnetPct, resetsAt: resetsAt(r.seven_day_sonnet?.resets_at) })
  }
  const opusPct = windowFromUtilization(r.seven_day_opus?.utilization)
  if (opusPct !== null) {
    out.push({ label: 'weekly (opus)', percent: opusPct, resetsAt: resetsAt(r.seven_day_opus?.resets_at) })
  }
  return out
}

export async function fetchAnthropicOAuthUsage(accessToken: string): Promise<OAuthUsageResponse> {
  const res = await fetch('https://api.anthropic.com/api/oauth/usage', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'oauth-2025-04-20'
    }
  })
  if (!res.ok) {
    throw new Error(`Anthropic OAuth usage API returned ${res.status}`)
  }
  return await res.json() as OAuthUsageResponse
}
