import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Die Kernlogik der Tools besteht aus reinen Funktionen ohne Nuxt-Kontext.
// Deshalb reicht eine schlanke Node-Umgebung ohne Nuxt-Runtime.
export default defineConfig({
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./app', import.meta.url))
    }
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    passWithNoTests: true
  }
})
