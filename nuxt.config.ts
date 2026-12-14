// https://nuxt.com/docs/api/configuration/nuxt-config
const baseURL = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui'],

  devtools: { enabled: false },

  // Fully static app: `nuxt generate` prerenders every page and there is no
  // server at runtime. The app lives under / (custom domain on GitHub Pages).
  // NUXT_APP_BASE_URL can change this at build time.
  app: {
    baseURL,
    // Short fade and rise between pages (styles in main.css).
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      // Dark only: the design has no light theme.
      htmlAttrs: { lang: 'en', class: 'dark' },
      title: 'werkbank',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'color-scheme', content: 'dark' },
        { name: 'description', content: 'Small, useful everyday tools. Everything runs locally in your browser.' }
      ],
      // Head links are not prefixed with baseURL by Nuxt, so do it here.
      link: [
        { rel: 'icon', href: `${baseURL}favicon.ico`, sizes: '32x32' },
        { rel: 'icon', href: `${baseURL}favicon.svg`, type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: `${baseURL}apple-touch-icon.png` }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  ui: {
    // Fonts come from @fontsource packages (see main.css), never from a CDN.
    fonts: false,
    // Dark only, so no color mode switch and no color mode script.
    colorMode: false,
    theme: {
      colors: ['primary', 'info', 'success', 'warning', 'error']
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

  vite: {
    resolve: {
      // transformers.js imports the new native WebGPU backend of ONNX Runtime,
      // which fails on some mobile GPUs. The default build uses the older,
      // proven JavaScript WebGPU backend (JSEP) with the same API.
      alias: [{ find: /^onnxruntime-web\/webgpu$/, replacement: 'onnxruntime-web' }]
    },
    build: {
      // Vite inlines small files as data: URLs. The CSP only allows fonts
      // from our own origin, so font files are always emitted as files.
      assetsInlineLimit: (file: string) => /\.woff2?$/.test(file) ? false : undefined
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
