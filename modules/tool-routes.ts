import { resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

interface RegistryModule {
  tools: { id: string }[]
}

/**
 * Trägt jede Tool-Route aus der Registry zum Vorrendern ein, damit
 * Direktaufruf und Reload auf GitHub Pages ohne 404 funktionieren.
 *
 * Die Registry wird bewusst über einen berechneten Pfad geladen: So zieht die
 * Typprüfung der Build-Konfiguration nicht die Vue-Komponenten der Tools mit.
 * Deren Lazy-Imports werden beim Laden nicht ausgeführt.
 */
export default defineNuxtModule({
  meta: { name: 'werkbank-tool-routes' },
  async setup(_options, nuxt) {
    const registryPath = resolve(nuxt.options.srcDir, 'tools', 'registry.ts')
    const { tools } = await import(registryPath) as RegistryModule
    const routes = tools.map(tool => `/tools/${tool.id}`)
    nuxt.options.nitro.prerender ??= {}
    nuxt.options.nitro.prerender.routes = [...(nuxt.options.nitro.prerender.routes ?? []), ...routes]
  }
})
