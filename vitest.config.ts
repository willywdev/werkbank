import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// The core logic of every tool consists of pure functions without a Nuxt
// context, so a lean Node environment without the Nuxt runtime is enough.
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
