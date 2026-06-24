<script setup lang="ts">
useHead({
  htmlAttrs: { lang: 'en' },
  bodyAttrs: { class: 'font-pixel' }
})
</script>

<template>
  <div class="viewport">
    <NuxtPage />
  </div>
</template>

<style scoped>
.viewport {
  width: 1280px;
  height: 720px;
  overflow: hidden;
  margin: 0 auto;
  background: var(--bg-deep);
  color: var(--text-primary);
}
</style>
