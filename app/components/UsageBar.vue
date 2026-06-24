<script setup lang="ts">
const props = defineProps<{
  percent: number
  label: string
  thresholdYellow: number
  thresholdRed: number
}>()

const remaining = computed(() => Math.max(0, Math.min(100, 100 - props.percent)))

const severity = computed<'ok' | 'warn' | 'crit'>(() => {
  const r = remaining.value
  if (r < props.thresholdRed) return 'crit'
  if (r < props.thresholdYellow) return 'warn'
  return 'ok'
})

const fillPercent = computed(() => props.percent)

const segments = computed(() => {
  const total = 20
  const filled = Math.round((fillPercent.value / 100) * total)
  return Array.from({ length: total }, (_, i) => i < filled)
})
</script>

<template>
  <div class="usage-bar" :data-severity="severity">
    <div class="usage-bar__segments">
      <span
        v-for="(on, i) in segments"
        :key="i"
        class="segment"
        :class="{ 'segment--on': on }"
      />
    </div>
    <div class="usage-bar__readout">
      <span class="percent">{{ Math.round(fillPercent) }}%</span>
      <span class="label">[{{ label }}]</span>
    </div>
  </div>
</template>

<style scoped>
.usage-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-family: 'Press Start 2P', monospace;
  font-size: 10px;
}
.usage-bar__segments {
  display: grid;
  grid-template-columns: repeat(20, 1fr);
  gap: 2px;
  height: 18px;
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
  padding: 2px;
}
.segment { background: transparent; }
.segment--on { background: var(--bar-ok); }
.usage-bar[data-severity='warn'] .segment--on { background: var(--bar-warn); }
.usage-bar[data-severity='crit'] .segment--on { background: var(--bar-crit); }
.usage-bar__readout { display: flex; gap: 12px; color: var(--text-primary); }
.percent { color: var(--text-primary); }
.label { color: var(--text-muted); }
</style>
