import { db } from '~~/server/utils/db'
import { providerSettings } from '~~/server/db/schema'
import { eq } from 'drizzle-orm'
import { encryptCredentials } from '~~/server/utils/encrypt'
import { ALL_PROVIDERS } from '~~/server/providers/registry'
import type { ProviderKey } from '~~/server/providers/base'

interface PutBody {
  providers: Array<{
    providerKey: string
    enabled?: boolean
    displayName?: string | null
    credentials?: unknown
    thresholdYellow?: number
    thresholdRed?: number
    pollIntervalSeconds?: number
    sortOrder?: number
  }>
}

const VALID_KEYS = new Set<string>(ALL_PROVIDERS.map((p) => p.key))

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const encryptionKey = config.encryptionKey
  if (!encryptionKey) {
    throw createError({ statusCode: 500, statusMessage: 'NUXT_ENCRYPTION_KEY not configured' })
  }
  const body = await readBody<PutBody>(event)
  if (!body || !Array.isArray(body.providers)) {
    throw createError({ statusCode: 400, statusMessage: 'body.providers must be an array' })
  }

  const now = Date.now()
  for (const incoming of body.providers) {
    if (!VALID_KEYS.has(incoming.providerKey)) {
      throw createError({ statusCode: 400, statusMessage: `Unknown provider: ${incoming.providerKey}` })
    }
    const providerKey = incoming.providerKey as ProviderKey
    const existing = await db.select().from(providerSettings).where(eq(providerSettings.providerKey, providerKey))

    let credentials = existing[0]?.credentials ?? ''
    let credentialsKind: 'api-key' | 'cookie' | null = (existing[0]?.credentialsKind ?? null) as 'api-key' | 'cookie' | null
    if (incoming.credentials !== undefined && incoming.credentials !== null) {
      const json = JSON.stringify(incoming.credentials)
      credentials = encryptCredentials(json, encryptionKey)
      const credObj = incoming.credentials as { kind?: string }
      if (credObj && (credObj.kind === 'api-key' || credObj.kind === 'cookie')) {
        credentialsKind = credObj.kind
      }
    }

    const values = {
      providerKey,
      enabled: incoming.enabled ?? existing[0]?.enabled ?? false,
      displayName: incoming.displayName ?? existing[0]?.displayName ?? null,
      credentials,
      credentialsKind,
      thresholdYellow: incoming.thresholdYellow ?? existing[0]?.thresholdYellow ?? 25,
      thresholdRed: incoming.thresholdRed ?? existing[0]?.thresholdRed ?? 10,
      pollIntervalSeconds: incoming.pollIntervalSeconds ?? existing[0]?.pollIntervalSeconds ?? 300,
      sortOrder: incoming.sortOrder ?? existing[0]?.sortOrder ?? 0,
      createdAt: existing[0]?.createdAt ?? now,
      updatedAt: now
    }

    if (existing.length === 0) {
      await db.insert(providerSettings).values(values)
    } else {
      await db.update(providerSettings).set(values).where(eq(providerSettings.providerKey, providerKey))
    }
  }

  return { ok: true }
})