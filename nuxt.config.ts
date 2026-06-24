export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/fonts', '@nuxtjs/tailwindcss'],
  css: ['~/assets/css/pixel.css', '~/assets/css/palette.css', '~/assets/css/animations.css'],
  fonts: {
    families: [
      { name: 'Press Start 2P', provider: 'google', weights: [400] }
    ]
  },
  app: {
    head: {
      title: 'AI Limits',
      meta: [{ name: 'viewport', content: 'width=1280, initial-scale=1' }]
    }
  },
  nitro: {
    plugins: ['~/server/plugins/polling.ts']
  },
  runtimeConfig: {
    encryptionKey: process.env.NUXT_ENCRYPTION_KEY ?? ''
  }
})
