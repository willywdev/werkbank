// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui'],

  devtools: { enabled: false },

  // Fully static app: `nuxt generate` prerenders every page and there is no
  // server at runtime. On GitHub Pages the app lives under /werkbank/,
  // locally under /. NUXT_APP_BASE_URL controls this at build time.
  app: {
    baseURL: process.env.NUXT_APP_BASE_URL || '/',
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'werkbank',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Small, useful everyday tools. Everything runs locally in your browser.' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  // No web fonts: system fonts avoid requests to Google Fonts and the like.
  ui: {
    fonts: false,
    theme: {
      // Additional color aliases for the colored category tiles
      colors: ['primary', 'secondary', 'tertiary', 'quaternary', 'accent', 'info', 'success', 'warning', 'error']
    }
  },

  compatibilityDate: '2026-12-01',

  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: true,
      failOnError: true,
      // modules/tool-routes.ts adds every tool route from the registry.
      routes: ['/']
    }
  },

  typescript: {
    strict: true
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  // Icons are bundled into the client exclusively from the locally installed
  // Iconify set. There is never a runtime request to the Iconify API.
  icon: {
    provider: 'none',
    fallbackToApi: false,
    clientBundle: {
      scan: {
        globInclude: ['app/**/*.{vue,ts}']
      }
    }
  }
})
