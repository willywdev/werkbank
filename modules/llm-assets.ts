import { createHash } from 'node:crypto'
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { defineNuxtModule } from '@nuxt/kit'

/**
 * Serves the small language model of the commit message tool from this site
 * under /llm/, so the browser never talks to Hugging Face or a CDN:
 *
 * - the WebGPU build of the ONNX runtime that transformers.js loads, and
 * - Qwen2.5-Coder-0.5B-Instruct (4-bit, about 555 MB), downloaded once at
 *   build time from a pinned commit and checked against its SHA-256.
 *
 * The model file is served in parts of 64 MiB, because static hosts handle
 * many small files better than one huge one; the worker joins them again.
 * A local build without network continues without the model and the tool
 * falls back to its rules. On CI a failed download fails the build.
 */
export const LLM_MODEL_ID = 'qwen2.5-coder-0.5b-instruct'
const REPO = 'onnx-community/Qwen2.5-Coder-0.5B-Instruct'
const REVISION = '604bb1988ff789d5024d589c63cf9ae81c0c8ab5'
const MODEL_FILE = 'onnx/model_q4f16.onnx'
const MODEL_SHA256 = '60c076ac0d3910881fe0cad75997e803459a5f71bb74bcbcd82407ef83db7ba0'
const SMALL_FILES: Record<string, string> = {
  'config.json': '0cc602159ab086bffa8500296b95f067dfc6b690863f7393b3ac5c82137c059b',
  'generation_config.json': '519a8db66fcfd0d18731eb75169ff8393a6f9c479fd50142fb5ee2580bb9ae64',
  'tokenizer.json': '9c5ae00e602b8860cbd784ba82a8aa14e8feecec692e7076590d014d7b7fdafa',
  'tokenizer_config.json': '6a14243f0ae04884e597b3f032c05e15de9f417318fdcac24ab4e2680e691430'
}
const PART_BYTES = 64 * 1024 * 1024
const ORT_FILES = ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']

async function download(url: string): Promise<Response> {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`)
  return response
}

/** Streams the model into parts while hashing it; nothing is kept unless the hash matches. */
async function downloadModel(dir: string): Promise<void> {
  const manifestPath = join(dir, `${MODEL_FILE}.parts.json`)
  if (existsSync(manifestPath) && JSON.parse(readFileSync(manifestPath, 'utf8')).sha256 === MODEL_SHA256) return
  const tmp = join(dir, 'onnx.tmp')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  const response = await download(`https://huggingface.co/${REPO}/resolve/${REVISION}/${MODEL_FILE}`)
  const hash = createHash('sha256')
  const parts: string[] = []
  let size = 0
  let partSize = PART_BYTES
  let out: ReturnType<typeof createWriteStream> | undefined
  const close = () => new Promise<void>((done, fail) => out ? out.end((e?: Error | null) => e ? fail(e) : done()) : done())
  const base = MODEL_FILE.split('/').pop()!
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    hash.update(chunk)
    size += chunk.length
    let offset = 0
    while (offset < chunk.length) {
      if (partSize >= PART_BYTES) {
        await close()
        const name = `${base}.${String(parts.length).padStart(3, '0')}`
        parts.push(name)
        out = createWriteStream(join(tmp, name))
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
  if (sha256 !== MODEL_SHA256) throw new Error(`${MODEL_FILE}: SHA-256 ${sha256} does not match the pinned ${MODEL_SHA256}`)
  writeFileSync(join(tmp, `${base}.parts.json`), JSON.stringify({ size, sha256, parts }))
  rmSync(join(dir, 'onnx'), { recursive: true, force: true })
  renameSync(tmp, join(dir, 'onnx'))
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
  await downloadModel(dir)
}

export default defineNuxtModule({
  meta: { name: 'werkbank-llm-assets' },
  setup(_options, nuxt) {
    // Not inside buildDir: Nuxt empties that before a production build.
    const outDir = resolve(nuxt.options.rootDir, 'node_modules', '.cache', 'werkbank-llm')
    const ortDir = join(outDir, 'ort')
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
      const dir = join(outDir, 'models', LLM_MODEL_ID)
      try {
        await ensureModel(dir)
      } catch (error) {
        rmSync(join(dir, 'onnx.tmp'), { recursive: true, force: true })
        if (process.env.CI) throw error
        console.warn(`[llm-assets] The commit message model was not downloaded, the tool will use its rules only: ${error instanceof Error ? error.message : error}`)
      }
    })
  }
})
