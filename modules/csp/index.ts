import { defineNuxtModule } from '@nuxt/kit'
import { injectSecurityMeta } from './policy'

/**
 * Writes a Content Security Policy into every HTML page during prerendering.
 * The policy is not applied in the dev server, because Vite needs inline
 * scripts and HMR connections there. Verify it with `pnpm generate` + `pnpm preview`.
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
