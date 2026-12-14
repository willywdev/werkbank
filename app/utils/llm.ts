import type { ChatMessage } from './commit'
import { listStoredZip } from './zip'

export interface LlmModel {
  /** Folder below /llm/models/; also the key of its files in the browser cache. */
  id: string
  name: string
  bytes: number
}

/** Served from /llm/ by modules/llm-assets.ts. */
export const BUILTIN_MODEL: LlmModel = { id: 'qwen2.5-coder-0.5b-instruct', name: 'Qwen2.5-Coder 0.5B', bytes: 555_000_000 }

/**
 * Larger model the user downloads as a ZIP from the GitHub release (published
 * by .github/workflows/model-release.yml) and drops on the page. It never
 * comes from this site: every file is checked against these hashes and then
 * stored in the browser cache, where transformers.js looks for it.
 */
export const LARGE_MODEL: LlmModel & { zipUrl: string, zipBytes: number, files: Record<string, string> } = {
  id: 'qwen2.5-coder-1.5b-instruct',
  name: 'Qwen2.5-Coder 1.5B',
  bytes: 1_340_000_000,
  zipBytes: 1_355_668_865,
  zipUrl: 'https://github.com/willywdev/werkbank/releases/download/model-qwen2.5-coder-1.5b-instruct-q4f16/qwen2.5-coder-1.5b-instruct.zip',
  files: {
    'config.json': 'debf0b90deaf6cbcb066fc26e048d4f14414828114a206b09f263730b1ad7f3c',
    'generation_config.json': '0dc30d5b7f022dcbfaaef3e55340642208a3b0436214346caf1c522c009f699d',
    'tokenizer.json': '9c5ae00e602b8860cbd784ba82a8aa14e8feecec692e7076590d014d7b7fdafa',
    'tokenizer_config.json': '6a14243f0ae04884e597b3f032c05e15de9f417318fdcac24ab4e2680e691430',
    'onnx/model_q4f16.onnx': '0e33cbfde4be371039daad0032fb3782170442e6901a25d4deabe96117b89882'
  }
}

const CACHE_NAME = 'transformers-cache'

export type CommitWorkerRequest
  = | { type: 'load', model: string }
    | { type: 'generate', id: number, messages: ChatMessage[], maxTokens: number, sample: boolean, multiline: boolean }
    | { type: 'stop' }

export type CommitWorkerResponse
  = | { type: 'progress', loaded: number, total: number }
    | { type: 'ready' }
    | { type: 'token', id: number, text: string }
    | { type: 'done', id: number, text: string }
    | { type: 'error', id?: number, message: string }

/** Path of the model files on this site, e.g. /llm/ */
export function llmBase(appBase: string): string {
  return `${appBase.replace(/\/?$/, '/')}llm/`
}

/** URL under which transformers.js looks up a model file, on the site and in its cache. */
function fileUrl(base: string, model: LlmModel, path: string): string {
  return new URL(`${base}models/${model.id}/${path}`, location.origin).href
}

/** Why no model can run in this browser, or undefined when it can. */
export async function gpuUnsupportedReason(): Promise<string | undefined> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu
  if (!gpu) return 'This browser has no WebGPU. Current Chrome, Edge and Safari have it; Firefox only on some systems.'
  const adapter = await gpu.requestAdapter().catch(() => null)
  if (!adapter) return 'WebGPU is turned off or no graphics adapter is available.'
  if (!adapter.features.has('shader-f16')) return 'The graphics adapter lacks 16-bit float support (shader-f16), which the model needs.'
  return undefined
}

/** True when this build of the site ships the built-in model. */
export async function builtinAvailable(base: string): Promise<boolean> {
  const manifest = await fetch(`${fileUrl(base, BUILTIN_MODEL, 'onnx/model_q4f16.onnx')}.parts.json`, { method: 'HEAD' }).catch(() => undefined)
  return !!manifest?.ok
}

/** True when an earlier visit already stored the built-in model in the browser cache. */
export function builtinCached(base: string): Promise<boolean> {
  return cached(fileUrl(base, BUILTIN_MODEL, 'onnx/model_q4f16.onnx'))
}

/** True when every file of the large model is in the browser cache. */
export async function largeModelCached(base: string): Promise<boolean> {
  const all = await Promise.all(Object.keys(LARGE_MODEL.files).map(path => cached(fileUrl(base, LARGE_MODEL, path))))
  return all.every(Boolean)
}

async function cached(url: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  try {
    return !!(await (await caches.open(CACHE_NAME)).match(url))
  } catch {
    return false
  }
}

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Checks the files in the dropped ZIP against the pinned hashes and stores
 * them in the browser cache. Nothing is stored unless every file matches.
 */
export async function importLargeModel(zip: File, base: string, onProgress: (done: number, total: number) => void): Promise<void> {
  if (typeof caches === 'undefined') throw new Error('This browser cannot store the model (no Cache Storage).')
  const entries = await listStoredZip(zip)
  const files = Object.entries(LARGE_MODEL.files).map(([path, sha256]) => {
    const entry = entries.find(e => e.name === `${LARGE_MODEL.id}/${path}`)
    if (!entry) throw new Error(`This is not the ${LARGE_MODEL.name} ZIP: ${path} is missing.`)
    return { path, sha256, blob: zip.slice(entry.start, entry.start + entry.size) }
  })
  const total = files.reduce((n, f) => n + f.blob.size, 0)
  const estimate = await navigator.storage?.estimate?.()
  if (estimate?.quota !== undefined && estimate.usage !== undefined && estimate.quota - estimate.usage < total) {
    throw new Error('Not enough browser storage for the model. Free some disk space and try again.')
  }
  let done = 0
  onProgress(0, total)
  for (const f of files) {
    const digest = hex(await crypto.subtle.digest('SHA-256', await f.blob.arrayBuffer()))
    if (digest !== f.sha256) throw new Error(`${f.path} does not match the published model. Download the ZIP again.`)
    done += f.blob.size
    onProgress(done, total)
  }
  const cache = await caches.open(CACHE_NAME)
  for (const f of files) {
    await cache.put(fileUrl(base, LARGE_MODEL, f.path), new Response(f.blob, { headers: { 'content-length': String(f.blob.size) } }))
  }
  // Ask the browser not to evict 1.3 GB under storage pressure.
  await navigator.storage?.persist?.().catch(() => false)
}

export async function removeLargeModel(base: string): Promise<void> {
  if (typeof caches === 'undefined') return
  const cache = await caches.open(CACHE_NAME)
  await Promise.all(Object.keys(LARGE_MODEL.files).map(path => cache.delete(fileUrl(base, LARGE_MODEL, path))))
}
