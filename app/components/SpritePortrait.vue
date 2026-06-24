<script setup lang="ts">
import type { ProviderKey } from '~~/server/providers/base'

const props = defineProps<{ provider: ProviderKey; size?: number; bobOffset?: number }>()
const size = computed(() => props.size ?? 64)
const src = computed(() => `/sprites/${props.provider}.png`)
const style = computed(() => ({
  width: `${size.value}px`,
  height: `${size.value}px`,
  animationDelay: `${(props.bobOffset ?? 0) * 0.3}s`
}))
</script>

<template>
  <img
    :src="src"
    :width="size"
    :height="size"
    class="sprite blip"
    :style="style"
    alt=""
    @error="($event.target as HTMLImageElement).src = '/sprites/placeholder.png'"
  />
</template>

<style scoped>
.sprite {
  display: block;
  image-rendering: pixelated;
  object-fit: contain;
  background: var(--bg-deep);
  border: 2px solid var(--trim-gold-dark);
}
</style>
