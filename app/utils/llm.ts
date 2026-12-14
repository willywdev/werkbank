import type { ChatMessage } from './commit'

/** Served from /llm/ by modules/llm-assets.ts. */
export const LLM_MODEL_ID = 'qwen2.5-coder-0.5b-instruct'
export const LLM_MODEL_NAME = 'Qwen2.5-Coder 0.5B'
export const LLM_DOWNLOAD_BYTES = 555_000_000
const MODEL_PATH = `models/${LLM_MODEL_ID}/onnx/model_q4f16.onnx`

export type CommitWorkerRequest
  = | { type: 'load', base: string, model: string }
    | { type: 'generate', id: number, messages: ChatMessage[], maxTokens: number, sample: boolean, multiline: boolean }
    | { type: 'stop' }

export type CommitWorkerResponse
  = | { type: 'progress', loaded: number, total: number }
    | { type: 'ready' }
    | { type: 'token', id: number, text: string }
    | { type: 'done', id: number, text: string }
    | { type: 'error', id?: number, message: string }

/** Absolute base URL of the model files, e.g. https://werkbank.willyw.dev/llm/ */
export function llmBase(appBase: string): string {
  return new URL(`${appBase.replace(/\/?$/, '/')}llm/`, location.origin).href
}

/** Why the model cannot run here, or undefined when it can. */
export async function modelUnsupportedReason(base: string): Promise<string | undefined> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu
  if (!gpu) return 'This browser has no WebGPU. Current Chrome, Edge and Safari have it; Firefox only on some systems.'
  const adapter = await gpu.requestAdapter().catch(() => null)
  if (!adapter) return 'WebGPU is turned off or no graphics adapter is available.'
  if (!adapter.features.has('shader-f16')) return 'The graphics adapter lacks 16-bit float support (shader-f16), which the model needs.'
  const manifest = await fetch(`${base}${MODEL_PATH}.parts.json`, { method: 'HEAD' }).catch(() => undefined)
  if (!manifest?.ok) return 'The model is not part of this build of the site.'
  return undefined
}

/** True when an earlier visit already stored the model in the browser cache. */
export async function modelCached(base: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  try {
    const cache = await caches.open('transformers-cache')
    return !!(await cache.match(`${base}${MODEL_PATH}`))
  } catch {
    return false
  }
}
