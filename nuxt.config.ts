// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/ui'],

  devtools: { enabled: false },

  css: ['~/assets/css/main.css'],

  // Keine Webfonts: System-Fonts verhindern Requests an Google Fonts & Co.
  ui: {
    fonts: false
  },

  compatibilityDate: '2026-12-01',

  typescript: {
    strict: true
  },

  // Icons werden ausschließlich aus dem lokal installierten Iconify-Set
  // in das Client-Bundle übernommen. Kein Laufzeitabruf bei der Iconify-API.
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
