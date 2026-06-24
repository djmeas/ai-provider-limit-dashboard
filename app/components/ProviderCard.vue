<script setup lang="ts">
import type { NormalizedSnapshot, ProviderKey } from '~~/server/providers/base'

const props = defineProps<{
  snapshot: NormalizedSnapshot | null
  providerKey: ProviderKey
  displayName: string
  tierLabel?: string | null
  thresholdYellow: number
  thresholdRed: number
  bobOffset?: number
}>()

const errorState = computed(() => !!props.snapshot?.error)
const errorMessage = computed(() => props.snapshot?.error ?? '')
const showCookieExpired = computed(() =>
  errorState.value && /cookie expired|re-paste/i.test(errorMessage.value)
)
const hasData = computed(() => props.snapshot !== null && props.snapshot !== undefined)

const percent = computed(() => {
  if (errorState.value) return 0
  return props.snapshot?.usagePercent ?? 0
})
const windowLabel = computed(() => props.snapshot?.windowDescription ?? 'no data')
const resetAt = computed(() => props.snapshot?.resetAt ?? null)

const resetText = computed(() => {
  if (!resetAt.value) return ''
  const ms = resetAt.value - Date.now()
  if (ms <= 0) return 'resetting'
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  return h > 0 ? `Resets ${h}h${m.toString().padStart(2, '0')}m` : `Resets ${m}m`
})
</script>

<template>
  <article class="card panel wipe-in" :data-provider="providerKey">
    <header class="card__head">
      <SpritePortrait :provider="providerKey" :bob-offset="bobOffset ?? 0" />
      <div class="card__title">
        <div class="card__name">{{ displayName }}</div>
        <div v-if="tierLabel" class="card__tier">{{ tierLabel }}</div>
      </div>
    </header>

    <div v-if="showCookieExpired" class="card__error pulse-error">
      COOKIE EXPIRED — RE-PASTE IN SETTINGS
    </div>
    <div v-else-if="errorState" class="card__error">
      {{ errorMessage }}
    </div>
    <div v-else-if="!hasData" class="card__pending">
      FETCHING…
    </div>

    <UsageBar
      v-if="!errorState && hasData"
      :percent="percent"
      :label="windowLabel"
      :threshold-yellow="thresholdYellow"
      :threshold-red="thresholdRed"
    />

    <footer v-if="!errorState && hasData && resetText" class="card__reset">
      {{ resetText }}
    </footer>
  </article>
</template>

<style scoped>
.card {
  display: grid;
  grid-template-columns: 80px 1fr;
  grid-template-rows: auto auto auto;
  grid-column-gap: 16px;
  grid-row-gap: 8px;
  align-items: center;
  padding: 12px 16px;
}
.card__head { grid-column: 1; grid-row: 1 / span 3; }
.card__title { grid-column: 2; grid-row: 1; }
.card__name {
  font-size: 18px;
  color: var(--trim-gold);
  text-shadow: 2px 2px 0 var(--trim-gold-dark);
}
.card__tier { font-size: 10px; color: var(--text-muted); margin-top: 4px; }
.card__reset { grid-column: 2; grid-row: 3; color: var(--text-muted); font-size: 10px; }
.card__error {
  grid-column: 2; grid-row: 2;
  color: var(--text-error);
  font-size: 10px;
}
.card__pending {
  grid-column: 2; grid-row: 2;
  color: var(--text-muted);
  font-size: 10px;
  letter-spacing: 1px;
  animation: pulse-error 1.2s ease-in-out infinite;
}
</style>
