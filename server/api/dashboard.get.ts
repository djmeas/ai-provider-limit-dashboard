import { ALL_PROVIDERS } from '~~/server/providers/registry'
import { getCache } from '~~/server/providers/base'

export default defineEventHandler(() => {
  const cache = getCache()
  const snapshots: Record<string, unknown> = {}
  for (const fetcher of ALL_PROVIDERS) {
    snapshots[fetcher.key] = cache.get(fetcher.key) ?? null
  }
  return { snapshots }
})
