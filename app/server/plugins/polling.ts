import { db } from '../../../server/utils/db'
import { providerSettings, usageSnapshots } from '../../../server/db/schema'
import { eq } from 'drizzle-orm'
import { ALL_PROVIDERS, getFetcher } from '../../../server/providers/registry'
import type { ProviderKey, NormalizedSnapshot } from '../../../server/providers/base'
import { getCache } from '../../../server/providers/base'
import { startScheduler } from '../../../server/polling/scheduler'
import { decryptCredentials } from '../../../server/utils/encrypt'

export default defineNitroPlugin((nitroApp) => {
  const fetchers = new Map<ProviderKey, ReturnType<typeof getFetcher>>(
    ALL_PROVIDERS.map((p) => [p.key, p])
  )

  const handle = startScheduler({
    getEnabledProviders: async () => {
      const rows = await db.select().from(providerSettings).where(eq(providerSettings.enabled, true))
      return rows.map((r) => ({
        providerKey: r.providerKey as ProviderKey,
        credentials: r.credentials,
        pollIntervalSeconds: r.pollIntervalSeconds
      }))
    },
    fetchers,
    decrypt: async (payload) => {
      const key = useRuntimeConfig().encryptionKey
      if (!key) throw new Error('NUXT_ENCRYPTION_KEY not configured')
      return decryptCredentials(payload, key)
    },
    upsertSnapshot: async (snapshot: NormalizedSnapshot) => {
      await db.insert(usageSnapshots).values({
        providerKey: snapshot.providerKey,
        fetchedAt: snapshot.fetchedAt,
        usagePercent: snapshot.usagePercent,
        resetAt: snapshot.resetAt,
        windowDescription: snapshot.windowDescription,
        rawResponse: snapshot.rawResponse === null ? null : JSON.stringify(snapshot.rawResponse),
        error: snapshot.error
      })
      getCache().set(snapshot.providerKey, snapshot)
    }
  })

  nitroApp.hooks.hook('close', () => handle.stop())
})
