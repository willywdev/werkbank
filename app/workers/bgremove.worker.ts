import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import mjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import modelUrl from '../assets/models/u2netp.onnx?url'
import { MODEL_SIZE, type BgRequest, type BgResponse } from '../utils/bgremove'

// The runtime and the model are served from this site. One thread, because
// GitHub Pages cannot send the headers that shared memory needs.
ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl }
ort.env.wasm.numThreads = 1

let session: Promise<ort.InferenceSession> | undefined

self.onmessage = async (event: MessageEvent<BgRequest>) => {
  let response: BgResponse
  try {
    session ??= ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'] })
    const model = await session
    const input = new ort.Tensor('float32', event.data.input, [1, 3, MODEL_SIZE, MODEL_SIZE])
    const outputs = await model.run({ [model.inputNames[0]!]: input })
    // The first output is the fused, most detailed prediction.
    const mask = (outputs[model.outputNames[0]!]!.data as Float32Array).slice(0, MODEL_SIZE * MODEL_SIZE)
    response = { mask }
  } catch (e) {
    session = undefined
    response = { error: e instanceof Error ? e.message : String(e) }
  }
  self.postMessage(response, 'mask' in response ? [response.mask.buffer] : [])
}
