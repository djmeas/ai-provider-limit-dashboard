import { db } from '~~/server/utils/db'
import { providerSettings } from '~~/server/db/schema'

interface PublicSetting {
  providerKey: string
  enabled: boolean
  displayName: string | null
  thresholdYellow: number
  thresholdRed: number
  pollIntervalSeconds: number
  sortOrder: number
  hasCredentials: boolean
  credentialsKind: 'api-key' | 'cookie' | null
  updatedAt: number
}

export default defineEventHandler(async () => {
  const rows = await db.select().from(providerSettings)
  const providers: PublicSetting[] = rows.map((r) => {
    const kind = (r.credentialsKind ?? null) as 'api-key' | 'cookie' | null
    return {
      providerKey: r.providerKey,
      enabled: r.enabled,
      displayName: r.displayName,
      thresholdYellow: r.thresholdYellow,
      thresholdRed: r.thresholdRed,
      pollIntervalSeconds: r.pollIntervalSeconds,
      sortOrder: r.sortOrder,
      hasCredentials: r.credentials.length > 0,
      credentialsKind: kind,
      updatedAt: r.updatedAt
    }
  })
  return { providers }
})