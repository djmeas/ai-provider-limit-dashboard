import { eq, and, gte, desc } from 'drizzle-orm'
import { db } from '~~/server/utils/db'
import { usageSnapshots } from '~~/server/db/schema'
import type { ProviderKey } from '~~/server/providers/base'

export default defineEventHandler(async (event) => {
  const providerKey = getRouterParam(event, 'provider') as ProviderKey
  const query = getQuery(event)
  const days = Math.min(30, Math.max(1, Number(query.days ?? 7)))
  const since = Date.now() - days * 24 * 60 * 60 * 1000
  const rows = await db.select().from(usageSnapshots)
    .where(and(eq(usageSnapshots.providerKey, providerKey), gte(usageSnapshots.fetchedAt, since)))
    .orderBy(desc(usageSnapshots.fetchedAt))
  return { snapshots: rows }
})
