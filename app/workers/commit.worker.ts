import { AutoModelForCausalLM, AutoTokenizer, env, InterruptableStoppingCriteria, TextStreamer, type PreTrainedModel, type PreTrainedTokenizer } from '@huggingface/transformers'
import type { CommitWorkerRequest, CommitWorkerResponse } from '../utils/llm'

const post = (message: CommitWorkerResponse) => self.postMessage(message)

let loaded: Promise<{ tokenizer: PreTrainedTokenizer, model: PreTrainedModel }> | undefined
const stopping = new InterruptableStoppingCriteria()

/** The model is served in parts (see modules/llm-assets.ts); this joins them into one response. */
async function joinedModel(url: string): Promise<Response> {
  const manifest = await fetch(`${url}.parts.json`)
  if (!manifest.ok) return new Response(null, { status: 404 })
  const { size, parts } = await manifest.json() as { size: number, parts: string[] }
  const dir = url.slice(0, url.lastIndexOf('/') + 1)
  let index = 0
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        if (!reader) {
          if (index >= parts.length) return controller.close()
          const part = await fetch(dir + parts[index++])
          if (!part.ok || !part.body) throw new Error(`Model part ${index} could not be loaded (HTTP ${part.status}).`)
          reader = part.body.getReader()
        }
        const { done, value } = await reader.read()
        if (!done) return controller.enqueue(value)
        reader = undefined
      }
    }
  })
  return new Response(body, { headers: { 'content-length': String(size), 'content-type': 'application/octet-stream' } })
}

function load(base: string, model: string) {
  env.allowRemoteModels = false
  env.allowLocalModels = true
  env.localModelPath = base + 'models/'
  env.backends.onnx.wasm!.wasmPaths = { mjs: `${base}ort/ort-wasm-simd-threaded.asyncify.mjs`, wasm: `${base}ort/ort-wasm-simd-threaded.asyncify.wasm` }
  env.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input)
    return url.endsWith('.onnx') ? joinedModel(url) : fetch(input, init)
  }
  // Download progress per file; the model file dominates, so the UI shows that one.
  const progress_callback = (info: { status: string, file?: string, loaded?: number, total?: number }) => {
    if (info.status === 'progress' && info.file?.endsWith('.onnx')) post({ type: 'progress', loaded: info.loaded ?? 0, total: info.total ?? 0 })
  }
  return Promise.all([
    AutoTokenizer.from_pretrained(model, { progress_callback }),
    AutoModelForCausalLM.from_pretrained(model, { dtype: 'q4f16', device: 'webgpu', progress_callback })
  ]).then(([tokenizer, model]) => ({ tokenizer, model }))
}

self.onmessage = async (event: MessageEvent<CommitWorkerRequest>) => {
  const request = event.data
  if (request.type === 'stop') {
    stopping.interrupt()
    return
  }
  try {
    if (request.type === 'load') {
      loaded ??= load(request.base, request.model)
      const { tokenizer, model } = await loaded
      // A first tiny run compiles the GPU shaders, so the first real answer comes faster.
      const warm = tokenizer('a')
      await model.generate({ ...warm, max_new_tokens: 1 })
      post({ type: 'ready' })
      return
    }
    if (!loaded) throw new Error('The model is not loaded.')
    const { tokenizer, model } = await loaded
    stopping.reset()
    let text = ''
    const streamer = new TextStreamer(tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (chunk: string) => {
        text += chunk
        post({ type: 'token', id: request.id, text })
        // Only the first line is used unless a body is wanted: stop early instead of waiting for more.
        if (!request.multiline && text.trim().includes('\n')) stopping.interrupt()
      }
    })
    const inputs = tokenizer.apply_chat_template(request.messages, { add_generation_prompt: true, return_dict: true })
    await model.generate({
      ...(inputs as object),
      max_new_tokens: request.maxTokens,
      do_sample: request.sample,
      temperature: 0.8,
      top_p: 0.9,
      repetition_penalty: 1.1,
      streamer,
      stopping_criteria: stopping
    })
    post({ type: 'done', id: request.id, text })
  } catch (e) {
    if (request.type === 'load') loaded = undefined
    post({ type: 'error', id: request.type === 'generate' ? request.id : undefined, message: e instanceof Error ? e.message : String(e) })
  }
}
