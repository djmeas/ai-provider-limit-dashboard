import type { NormalizedSnapshot, ProviderKey } from '~~/server/providers/base'

type SnapshotMap = Partial<Record<ProviderKey, NormalizedSnapshot | null>>

export function useDashboard() {
  const snapshots = useState<SnapshotMap>('dashboard-snapshots', () => ({}))
  const lastUpdated = useState<number | null>('dashboard-last-updated', () => null)

  async function refresh() {
    const res = await $fetch<{ snapshots: SnapshotMap }>('/api/dashboard')
    snapshots.value = res.snapshots
    lastUpdated.value = Date.now()
  }

  async function refreshOne(key: ProviderKey) {
    const res = await $fetch<{ snapshot: NormalizedSnapshot }>(`/api/providers/${key}/refresh`, { method: 'POST' })
    snapshots.value = { ...snapshots.value, [key]: res.snapshot }
  }

  return { snapshots, lastUpdated, refresh, refreshOne }
}