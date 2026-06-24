import { getFetcher } from '~~/server/providers/registry'
import { getCache, type ProviderKey, type NormalizedSnapshot } from '~~/server/providers/base'
import { db } from '~~/server/utils/db'
import { providerSettings, usageSnapshots } from '~~/server/db/schema'
import { eq } from 'drizzle-orm'
import { decryptCredentials } from '~~/server/utils/encrypt'

export default defineEventHandler(async (event): Promise<{ snapshot: NormalizedSnapshot }> => {
  const providerKey = getRouterParam(event, 'provider') as ProviderKey
  const fetcher = getFetcher(providerKey)

  const config = useRuntimeConfig()
  const encryptionKey = config.encryptionKey
  if (!encryptionKey) {
    throw createError({ statusCode: 500, statusMessage: 'NUXT_ENCRYPTION_KEY not configured' })
  }

  const rows = await db.select().from(providerSettings).where(eq(providerSettings.providerKey, providerKey))
  if (rows.length === 0 || !rows[0]) {
    throw createError({ statusCode: 404, statusMessage: `Provider ${providerKey} not configured` })
  }
  const plain = decryptCredentials(rows[0].credentials, encryptionKey)
  const creds = JSON.parse(plain)
  const snapshot = await fetcher.fetch(creds)
  await db.insert(usageSnapshots).values({
    providerKey: snapshot.providerKey,
    fetchedAt: snapshot.fetchedAt,
    usagePercent: snapshot.usagePercent,
    resetAt: snapshot.resetAt,
    windowDescription: snapshot.windowDescription,
    rawResponse: snapshot.rawResponse === null ? null : JSON.stringify(snapshot.rawResponse),
    error: snapshot.error
  })
  getCache().set(providerKey, snapshot)
  return { snapshot }
})
