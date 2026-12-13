import { defineNuxtModule } from '@nuxt/kit'
import { injectSecurityMeta } from './policy'

/**
 * Schreibt beim Vorrendern eine Content Security Policy in jede HTML-Seite.
 * Im Dev-Server greift die Policy nicht, weil Vite dort Inline-Skripte und
 * HMR-Verbindungen braucht. Geprüft wird sie mit `pnpm generate` + `pnpm preview`.
 */
export default defineNuxtModule({
  meta: { name: 'werkbank-csp' },
  setup(_options, nuxt) {
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:generate', (route) => {
        if (route.error || typeof route.contents !== 'string') {
          return
        }
        if (!route.fileName?.endsWith('.html')) {
          return
        }
        route.contents = injectSecurityMeta(route.contents)
      })
    })
  }
})
