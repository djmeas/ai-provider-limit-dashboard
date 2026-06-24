<script setup lang="ts">
import type { ProviderKey, NormalizedSnapshot } from '~~/server/providers/base'
import { getFetcher } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const route = useRoute()
const key = computed(() => route.params.provider as ProviderKey)
const fetcher = computed(() => getFetcher(key.value))

const { snapshots, refreshOne } = useDashboard()
const snapshot = computed<NormalizedSnapshot | null>(() => snapshots.value[key.value] ?? null)

interface HistoryRow { fetchedAt: number; usagePercent: number }
const history = ref<HistoryRow[]>([])

async function loadHistory() {
  const res = await $fetch<{ snapshots: HistoryRow[] }>(`/api/dashboard/${key.value}/history?days=7`)
  history.value = res.snapshots.reverse()
}

async function refreshBoth() {
  await refreshOne(key.value)
  await loadHistory()
}

onMounted(async () => {
  await loadHistory()
  if (!snapshot.value) await refreshOne(key.value)
})

const points = computed(() => history.value.map((r) => ({ t: r.fetchedAt, v: r.usagePercent })))

const rawJson = computed(() => {
  if (!snapshot.value?.rawResponse) return ''
  try { return JSON.stringify(snapshot.value.rawResponse, null, 2) } catch { return '' }
})

function onBack() { navigateTo('/dashboard') }
function onEsc(e: KeyboardEvent) { if (e.key === 'Escape') onBack() }
onMounted(() => window.addEventListener('keydown', onEsc))
onBeforeUnmount(() => window.removeEventListener('keydown', onEsc))
</script>

<template>
  <Teleport to="body">
    <div class="drill">
      <div class="drill__scrim" @click="onBack" />
      <div class="drill__panel panel">
        <header class="drill__head">
          <SpritePortrait :provider="key" :size="96" />
          <div>
            <div class="drill__name">{{ fetcher.displayName }}</div>
            <button class="drill__back" @click="onBack">← BACK</button>
          </div>
          <button class="drill__refresh" @click="refreshBoth">↻ REFRESH</button>
        </header>

        <section v-if="snapshot && !snapshot.error" class="drill__primary">
          <UsageBar
            :percent="snapshot.usagePercent"
            :label="snapshot.windowDescription ?? ''"
            :threshold-yellow="25"
            :threshold-red="10"
          />
        </section>
        <section v-else-if="snapshot?.error" class="drill__error">
          {{ snapshot.error }}
        </section>

        <section class="drill__history">
          <div class="drill__section-title">7-DAY HISTORY</div>
          <HistorySparkline :points="points" />
        </section>

        <details class="drill__raw">
          <summary>RAW RESPONSE</summary>
          <pre>{{ rawJson }}</pre>
        </details>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.drill { position: fixed; inset: 0; display: grid; place-items: center; z-index: 10; }
.drill__scrim { position: absolute; inset: 0; background: rgba(0,0,0,0.6); }
.drill__panel {
  position: relative;
  width: 960px; max-width: 100%;
  display: grid; gap: 16px; padding: 24px;
}
.drill__head { display: grid; grid-template-columns: auto 1fr auto; gap: 16px; align-items: center; }
.drill__name { font-size: 22px; color: var(--trim-gold); }
.drill__back, .drill__refresh {
  font-family: 'Press Start 2P', monospace; font-size: 10px;
  background: var(--bg-deep); color: var(--trim-gold);
  border: 2px solid var(--trim-gold-dark); padding: 8px 12px; cursor: pointer;
}
.drill__section-title { font-size: 10px; color: var(--text-muted); margin-bottom: 8px; }
.drill__error { color: var(--text-error); }
.drill__raw pre {
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
  padding: 12px;
  font-size: 10px;
  max-height: 240px;
  overflow: auto;
  color: var(--text-primary);
}
</style>