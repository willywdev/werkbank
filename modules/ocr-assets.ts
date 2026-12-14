import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

/**
 * Serves the files the OCR tool needs from this site under /ocr/: the
 * Tesseract worker, the WebAssembly core and the English and German language
 * data. Without this, tesseract.js would download them from a CDN.
 *
 * Only the LSTM cores are copied (the tool uses the LSTM engine); the worker
 * picks the fastest one the browser supports.
 */
const CORES = [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js'
]
const LANGUAGES = ['eng', 'deu']

export default defineNuxtModule({
  meta: { name: 'werkbank-ocr-assets' },
  setup(_options, nuxt) {
    const require = createRequire(join(nuxt.options.rootDir, 'package.json'))
    const tesseractDir = dirname(require.resolve('tesseract.js/package.json'))
    const coreDir = dirname(createRequire(join(tesseractDir, 'package.json')).resolve('tesseract.js-core/package.json'))
    // Not inside buildDir: Nuxt empties that before a production build.
    const outDir = resolve(nuxt.options.rootDir, 'node_modules', '.cache', 'werkbank-ocr')
    mkdirSync(outDir, { recursive: true })

    copyFileSync(join(tesseractDir, 'dist', 'worker.min.js'), join(outDir, 'worker.min.js'))
    for (const core of CORES) copyFileSync(join(coreDir, core), join(outDir, core))
    for (const lang of LANGUAGES) {
      const dataDir = dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`))
      copyFileSync(join(dataDir, '4.0.0_best_int', `${lang}.traineddata.gz`), join(outDir, `${lang}.traineddata.gz`))
    }

    nuxt.hook('nitro:config', (config) => {
      config.publicAssets ??= []
      config.publicAssets.push({ dir: outDir, baseURL: '/ocr', maxAge: 60 * 60 * 24 * 30 })
    })
  }
})
