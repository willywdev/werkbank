// https://nuxt.com/docs/api/configuration/nuxt-config
import { tools } from './app/tools/registry'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui'],

  devtools: { enabled: false },

  // Rein statische App: `nuxt generate` rendert alle Seiten vor, zur Laufzeit
  // gibt es keinen Server. Auf GitHub Pages liegt die App unter /werkbank/,
  // lokal unter /. Gesteuert wird das über NUXT_APP_BASE_URL beim Build.
  app: {
    baseURL: process.env.NUXT_APP_BASE_URL || '/',
    head: {
      htmlAttrs: { lang: 'de' },
      title: 'werkbank',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Kleine, nützliche Werkzeuge für den Alltag. Alles läuft lokal im Browser.' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  // Keine Webfonts: System-Fonts verhindern Requests an Google Fonts & Co.
  ui: {
    fonts: false,
    theme: {
      // Zusätzliche Farb-Aliase für die farbigen Kategorie-Kacheln
      colors: ['primary', 'secondary', 'tertiary', 'accent', 'info', 'success', 'warning', 'error']
    }
  },

  compatibilityDate: '2026-12-01',

  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: true,
      failOnError: true,
      // Jede Tool-Route wird vorgerendert, damit Direktaufruf und Reload
      // auf GitHub Pages ohne 404 funktionieren.
      routes: ['/', ...tools.map(tool => `/tools/${tool.id}`)]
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
