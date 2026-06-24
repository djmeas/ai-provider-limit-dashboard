// `defineNuxtConfig` from `nuxt/config` is exported as an `interface` that
// extends a callable type alias. TypeScript 6's interface-vs-type-alias
// resolution does not preserve the call signature on the redeclared
// interface, so we cast through `unknown` to a plain function shape.
import { defineNuxtConfig } from 'nuxt/config'

const defineConfig = defineNuxtConfig as unknown as (c: object) => object

export default defineConfig({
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
