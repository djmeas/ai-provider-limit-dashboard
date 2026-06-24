<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'
import { ALL_PROVIDERS, PROVIDER_DISPLAY_ORDER } from '~~/server/providers/registry'

definePageMeta({ middleware: [] })

const { snapshots, lastUpdated, refresh, refreshOne } = useDashboard()
const { providers: providerSettings, load: loadSettings } = useSettings()

const enabledKeys = computed<ProviderKey[]>(() => {
  const enabled = new Set(
    providerSettings.value.filter((p) => p.enabled).map((p) => p.providerKey)
  )
  return PROVIDER_DISPLAY_ORDER.filter((k) => enabled.has(k))
})

const lastUpdatedText = computed(() => {
  if (!lastUpdated.value) return 'never'
  const d = new Date(lastUpdated.value)
  return d.toLocaleTimeString()
})

let timer: ReturnType<typeof setInterval> | null = null
onMounted(async () => {
  await loadSettings()
  await refresh()
  timer = setInterval(refresh, 30_000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

function onSettingsClick() { navigateTo('/settings') }
function onRefreshAll() { refresh() }

function cardProps(key: ProviderKey) {
  const fetcher = ALL_PROVIDERS.find((p) => p.key === key)!
  const ps = providerSettings.value.find((p) => p.providerKey === key)
  const idx = PROVIDER_DISPLAY_ORDER.indexOf(key)
  return {
    snapshot: snapshots.value[key] ?? null,
    providerKey: key,
    displayName: fetcher.displayName,
    tierLabel: null,
    thresholdYellow: ps?.thresholdYellow ?? 25,
    thresholdRed: ps?.thresholdRed ?? 10,
    bobOffset: idx
  }
}
</script>

<template>
  <div class="layout">
    <header class="header">
      <div class="header__brand">AI LIMITS</div>
      <div class="header__actions">
        <button class="iconbtn" aria-label="Settings" @click="onSettingsClick">⚙</button>
        <button class="iconbtn" aria-label="Refresh" @click="onRefreshAll">↻</button>
        <span class="header__last">last: {{ lastUpdatedText }}</span>
      </div>
    </header>

    <main class="main">
      <EmptyState v-if="enabledKeys.length === 0" @go-settings="onSettingsClick" />
      <div v-else class="cards">
        <NuxtLink
          v-for="key in enabledKeys"
          :key="key"
          :to="`/dashboard/${key}`"
          class="card-link"
        >
          <ProviderCard v-bind="cardProps(key)" />
        </NuxtLink>
      </div>
    </main>

    <footer class="footer">
      <span>Next refresh in &lt; 5 min</span>
      <span>{{ enabledKeys.length }} provider{{ enabledKeys.length === 1 ? '' : 's' }} enabled</span>
    </footer>

    <NuxtPage />
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-rows: 60px 1fr 40px; height: 100%; }
.header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 24px; background: var(--bg-mid);
  border-bottom: 2px solid var(--trim-gold);
}
.header__brand { font-size: 18px; color: var(--trim-gold); text-shadow: 2px 2px 0 var(--trim-gold-dark); }
.header__actions { display: flex; align-items: center; gap: 12px; }
.header__last { color: var(--text-muted); font-size: 10px; }
.iconbtn {
  font-family: 'Press Start 2P', monospace; font-size: 14px;
  background: var(--bg-deep); color: var(--trim-gold);
  border: 2px solid var(--trim-gold-dark); padding: 4px 8px; cursor: pointer;
}
.main { padding: 16px; overflow: hidden; }
.cards { display: grid; grid-template-rows: repeat(auto-fit, minmax(0, 1fr)); gap: 12px; height: 100%; }
.card-link { text-decoration: none; color: inherit; display: block; }
.footer {
  display: flex; justify-content: space-between; padding: 0 24px;
  background: var(--bg-mid); border-top: 2px solid var(--trim-gold);
  color: var(--text-muted); font-size: 10px; align-items: center;
}
.layout > :deep(.drill) { position: absolute; inset: 0; z-index: 10; }
</style>