import { createHash } from 'node:crypto'
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

/**
 * Serves the small language model of the commit message tool from this site
 * under /llm/, so the browser never talks to Hugging Face or a CDN:
 *
 * - the WebGPU (JSEP) build of the ONNX runtime that transformers.js loads, and
 * - LFM2-350M (4-bit, about 258 MB), downloaded once at build time from a
 *   pinned commit and checked against its SHA-256 hashes.
 *
 * The large model files are served in parts of 64 MiB, because static hosts handle
 * many small files better than one huge one; the worker joins them again.
 * A local build without network continues without the model and the tool
 * falls back to its rules. On CI a failed download fails the build.
 */
export const LLM_MODEL_ID = 'lfm2-350m'
const REPO = 'onnx-community/LFM2-350M-ONNX'
const REVISION = 'ecc51d35a7edbc8f9ef6d23b59a5f036dcfc7ee8'
/** Served in parts; the worker joins them. */
const LARGE_FILES: Record<string, string> = {
  'onnx/model_q4f16.onnx': '3227fd58d43811630dd918b58d25ff8c5ef3d16b13e7efc5496205079990a82c',
  'onnx/model_q4f16.onnx_data': '16297d38c1b93159495c978142baa2542cda873537392235573360238eb0aeb1'
}
const SMALL_FILES: Record<string, string> = {
  'config.json': '5828fb2f22d478d13f68bb609baee33f4584993e47dbf0c0acbd0d4aacf8df42',
  'generation_config.json': '1be9f5bf1f044d6ce4ec91376c2bc14337078e1260a0ba56ff507c0c25ef1902',
  'tokenizer.json': 'bec04fe03d27dbcb6276b46e7d2325433323a8132a2f0404ea6bbf98250a9211',
  'tokenizer_config.json': '1635881015705807ba0fb6510d77a42e53fc041f4de12bb801f1685a62b7220d',
  // The model's license asks for a copy with every redistribution.
  'LICENSE': '55a61add48383d18363d9c80355acc747a1b0fb2bdb527964ce0583bb54b689d'
}
const PART_BYTES = 64 * 1024 * 1024
const ORT_FILES = ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']

async function download(url: string): Promise<Response> {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`)
  return response
}

/** Streams a file into parts while hashing it; nothing is kept unless the hash matches. */
async function downloadInParts(dir: string, file: string, expected: string): Promise<void> {
  const name = file.split('/').pop()!
  const target = join(dir, dirname(file))
  const manifestPath = join(target, `${name}.parts.json`)
  if (existsSync(manifestPath) && JSON.parse(readFileSync(manifestPath, 'utf8')).sha256 === expected) return
  const tmp = join(dir, 'parts.tmp')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  const response = await download(`https://huggingface.co/${REPO}/resolve/${REVISION}/${file}`)
  const hash = createHash('sha256')
  const parts: string[] = []
  let size = 0
  let partSize = PART_BYTES
  let out: ReturnType<typeof createWriteStream> | undefined
  const close = () => new Promise<void>((done, fail) => out ? out.end((e?: Error | null) => e ? fail(e) : done()) : done())
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    hash.update(chunk)
    size += chunk.length
    let offset = 0
    while (offset < chunk.length) {
      if (partSize >= PART_BYTES) {
        await close()
        const part = `${name}.${String(parts.length).padStart(3, '0')}`
        parts.push(part)
        out = createWriteStream(join(tmp, part))
        partSize = 0
      }
      const piece = chunk.subarray(offset, offset + PART_BYTES - partSize)
      if (!out!.write(piece)) await new Promise(done => out!.once('drain', done))
      partSize += piece.length
      offset += piece.length
    }
  }
  await close()
  const sha256 = hash.digest('hex')
  if (sha256 !== expected) throw new Error(`${file}: SHA-256 ${sha256} does not match the pinned ${expected}`)
  mkdirSync(target, { recursive: true })
  writeFileSync(join(tmp, 'manifest.json'), JSON.stringify({ size, sha256: expected, parts }))
  for (const part of parts) renameSync(join(tmp, part), join(target, part))
  // The manifest last: it marks the file as complete.
  renameSync(join(tmp, 'manifest.json'), manifestPath)
  rmSync(tmp, { recursive: true, force: true })
}

async function ensureModel(dir: string): Promise<void> {
  mkdirSync(dir, { recursive: true })
  for (const [file, expected] of Object.entries(SMALL_FILES)) {
    if (existsSync(join(dir, file))) continue
    const body = Buffer.from(await (await download(`https://huggingface.co/${REPO}/resolve/${REVISION}/${file}`)).arrayBuffer())
    const sha256 = createHash('sha256').update(body).digest('hex')
    if (sha256 !== expected) throw new Error(`${file}: SHA-256 ${sha256} does not match the pinned ${expected}`)
    writeFileSync(join(dir, file), body)
  }
  for (const [file, expected] of Object.entries(LARGE_FILES)) await downloadInParts(dir, file, expected)
}

export default defineNuxtModule({
  meta: { name: 'werkbank-llm-assets' },
  setup(_options, nuxt) {
    // Not inside buildDir: Nuxt empties that before a production build.
    const outDir = resolve(nuxt.options.rootDir, 'node_modules', '.cache', 'werkbank-llm')
    const ortDir = join(outDir, 'ort')
    rmSync(ortDir, { recursive: true, force: true })
    mkdirSync(ortDir, { recursive: true })

    // The runtime version transformers.js was built against, not the one the background remover uses.
    const transformersEntry = createRequire(join(nuxt.options.rootDir, 'package.json')).resolve('@huggingface/transformers')
    const ortDist = dirname(createRequire(transformersEntry).resolve('onnxruntime-web'))
    for (const file of ORT_FILES) copyFileSync(join(ortDist, file), join(ortDir, file))

    nuxt.hook('nitro:config', (config) => {
      config.publicAssets ??= []
      config.publicAssets.push({ dir: outDir, baseURL: '/llm', maxAge: 60 * 60 * 24 * 30 })
    })

    if (nuxt.options._prepare) return
    nuxt.hook('build:before', async () => {
      const models = join(outDir, 'models')
      const dir = join(models, LLM_MODEL_ID)
      // A model the site used before stays out of the build.
      if (existsSync(models)) for (const old of readdirSync(models)) if (old !== LLM_MODEL_ID) rmSync(join(models, old), { recursive: true, force: true })
      try {
        await ensureModel(dir)
      } catch (error) {
        rmSync(join(dir, 'parts.tmp'), { recursive: true, force: true })
        if (process.env.CI) throw error
        console.warn(`[llm-assets] The commit message model was not downloaded, the tool will use its rules only: ${error instanceof Error ? error.message : error}`)
      }
    })
  }
})
