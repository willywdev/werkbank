import { quantizePng, type PngJob, type PngResult } from '../utils/pngquant'

// Palette reduction takes a few seconds for large images; off the main thread the page stays responsive.
self.onmessage = async (event: MessageEvent<PngJob>) => {
  const { rgba, width, height, colors } = event.data
  let result: PngResult
  try {
    const png = await quantizePng(new Uint8Array(rgba), width, height, colors)
    result = { png: png.buffer as ArrayBuffer }
  } catch (e) {
    result = { error: e instanceof Error ? e.message : String(e) }
  }
  self.postMessage(result, 'png' in result ? [result.png] : [])
}
