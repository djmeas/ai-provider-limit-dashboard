<script setup lang="ts">
defineEmits<{ (e: 'go-settings'): void }>()
</script>

<template>
  <div class="empty panel">
    <div class="empty__title">NO PROVIDERS CONFIGURED</div>
    <button class="empty__btn" @click="$emit('go-settings')">→ GO TO SETTINGS</button>
  </div>
</template>

<style scoped>
.empty {
  display: grid;
  place-items: center;
  gap: 24px;
  height: 100%;
}
.empty__title { font-size: 24px; color: var(--text-primary); }
.empty__btn {
  font-family: 'Press Start 2P', monospace;
  font-size: 14px;
  background: var(--bg-deep);
  color: var(--trim-gold);
  border: 2px solid var(--trim-gold);
  padding: 16px 24px;
  cursor: pointer;
}
.empty__btn:hover { background: var(--bg-panel); }
</style>