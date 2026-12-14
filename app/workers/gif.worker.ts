import { GifBuilder, sharedPalette, type GifSettings } from '../utils/gif'

export type GifWorkerRequest
  = | { type: 'start', settings: GifSettings, samples?: Uint8ClampedArray }
    | { type: 'frame', rgba: Uint8ClampedArray, delay: number }
    | { type: 'finish' }

export type GifWorkerResponse = { type: 'ok' } | { type: 'done', gif: Uint8Array } | { type: 'error', error: string }

// Quantising and compressing frames is the slow part; here it does not block the page.
let builder: GifBuilder | undefined

self.onmessage = (event: MessageEvent<GifWorkerRequest>) => {
  const message = event.data
  try {
    if (message.type === 'start') {
      const { settings, samples } = message
      builder = new GifBuilder(settings, settings.sharedPalette && samples ? sharedPalette(samples, settings.colors) : undefined)
      self.postMessage({ type: 'ok' } satisfies GifWorkerResponse)
    } else if (message.type === 'frame') {
      if (!builder) throw new Error('The GIF was not started.')
      builder.addFrame(message.rgba, message.delay)
      self.postMessage({ type: 'ok' } satisfies GifWorkerResponse)
    } else {
      if (!builder) throw new Error('The GIF was not started.')
      const gif = builder.finish()
      builder = undefined
      self.postMessage({ type: 'done', gif } satisfies GifWorkerResponse, [gif.buffer])
    }
  } catch (e) {
    builder = undefined
    self.postMessage({ type: 'error', error: e instanceof Error ? e.message : String(e) } satisfies GifWorkerResponse)
  }
}
