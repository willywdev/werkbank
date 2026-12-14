import { resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

interface RegistryModule {
  tools: { id: string }[]
  categories: { id: string }[]
  legacyCategories: Map<string, string>
}

/**
 * Adds every tool and category route from the registry to the prerender list so that
 * direct access and reloads on GitHub Pages never return a 404.
 *
 * The registry is loaded through a computed path on purpose: this keeps the
 * type check of the build configuration from pulling in the tools' Vue
 * components. Their lazy imports are not executed when the registry loads.
 */
export default defineNuxtModule({
  meta: { name: 'werkbank-tool-routes' },
  async setup(_options, nuxt) {
    const registryPath = resolve(nuxt.options.srcDir, 'tools', 'registry.ts')
    const { tools, categories, legacyCategories } = await import(registryPath) as RegistryModule
    const routes = [
      ...categories.map(category => `/categories/${category.id}`),
      // Old category links: prerendered as redirects to their new category.
      ...[...legacyCategories.keys()].map(id => `/categories/${id}`),
      ...tools.map(tool => `/tools/${tool.id}`)
    ]
    nuxt.options.nitro.prerender ??= {}
    nuxt.options.nitro.prerender.routes = [...(nuxt.options.nitro.prerender.routes ?? []), ...routes]
  }
})
