<script setup lang="ts">
const props = defineProps<{ points: Array<{ t: number; v: number }>; width?: number; height?: number }>()
const W = computed(() => props.width ?? 700)
const H = computed(() => props.height ?? 80)

const path = computed(() => {
  if (props.points.length === 0) return ''
  const sorted = [...props.points].sort((a, b) => a.t - b.t)
  const minT = sorted[0]!.t
  const maxT = sorted[sorted.length - 1]!.t
  const range = maxT - minT || 1
  return sorted.map((p, i) => {
    const x = ((p.t - minT) / range) * W.value
    const y = H.value - (p.v / 100) * H.value
    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
})
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="spark">
    <path v-if="path" :d="path" stroke="var(--trim-gold)" stroke-width="2" fill="none" />
    <line :x1="0" :y1="H" :x2="W" :y2="H" stroke="var(--trim-gold-dark)" stroke-width="1" />
  </svg>
</template>

<style scoped>
.spark { display: block; background: var(--bg-deep); border: 2px solid var(--trim-gold-dark); }
</style>