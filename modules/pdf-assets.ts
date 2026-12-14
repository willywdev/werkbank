import { cpSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

/**
 * Serves the files pdf.js needs to render pages from this site under /pdfjs/:
 * the standard fonts (for PDFs that do not embed Helvetica, Times, …), the
 * character maps for CJK text, colour profiles and the image decoders.
 * Without them pdf.js would draw some text and images wrongly or not at all.
 */
const FOLDERS = ['standard_fonts', 'cmaps', 'iccs', 'wasm']

export default defineNuxtModule({
  meta: { name: 'werkbank-pdf-assets' },
  setup(_options, nuxt) {
    const require = createRequire(join(nuxt.options.rootDir, 'package.json'))
    const pdfjsDir = dirname(require.resolve('pdfjs-dist/package.json'))
    // Not inside buildDir: Nuxt empties that before a production build.
    const outDir = resolve(nuxt.options.rootDir, 'node_modules', '.cache', 'werkbank-pdfjs')
    mkdirSync(outDir, { recursive: true })
    for (const folder of FOLDERS) cpSync(join(pdfjsDir, folder), join(outDir, folder), { recursive: true })

    nuxt.hook('nitro:config', (config) => {
      config.publicAssets ??= []
      config.publicAssets.push({ dir: outDir, baseURL: '/pdfjs', maxAge: 60 * 60 * 24 * 30 })
    })
  }
})
