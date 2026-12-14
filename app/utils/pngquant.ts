import { applyPalette, quantize } from 'gifenc'

/**
 * Lossy PNG compression like TinyPNG: the image is reduced to a palette of
 * at most 256 colours (transparency included) and written as an indexed PNG,
 * which is usually 50–80 % smaller than a full-colour PNG.
 */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Writes an 8-bit indexed PNG. `palette` holds [r, g, b] or [r, g, b, a] entries. */
export async function encodeIndexedPng(index: Uint8Array, palette: number[][], width: number, height: number): Promise<Uint8Array> {
  if (!(Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0)) throw new RangeError('The image has no size.')
  if (index.length !== width * height) throw new RangeError('The pixel data does not match the image size.')
  if (!palette.length || palette.length > 256) throw new RangeError('The palette must have 1 to 256 colours.')

  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, 3, 0, 0, 0], 8) // 8 bits, indexed colour, deflate, no filter, no interlace

  const plte = new Uint8Array(palette.flatMap(([r, g, b]) => [r!, g!, b!]))
  const alphas = palette.map(entry => entry[3] ?? 255)
  const lastTranslucent = alphas.findLastIndex(a => a < 255)

  // Each row starts with filter type 0 (none), the usual choice for indexed images.
  const raw = new Uint8Array((width + 1) * height)
  for (let y = 0; y < height; y++) raw.set(index.subarray(y * width, (y + 1) * width), y * (width + 1) + 1)

  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('PLTE', plte),
    ...(lastTranslucent >= 0 ? [chunk('tRNS', new Uint8Array(alphas.slice(0, lastTranslucent + 1)))] : []),
    chunk('IDAT', await deflate(raw)),
    chunk('IEND', new Uint8Array())
  ]
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

/** Reduces RGBA pixels to at most `colors` colours (2–256) and encodes them as a PNG. */
export async function quantizePng(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number, colors: number): Promise<Uint8Array> {
  if (!(Number.isInteger(colors) && colors >= 2 && colors <= 256)) throw new RangeError('The number of colours must be between 2 and 256.')
  if (rgba.length !== width * height * 4) throw new RangeError('The pixel data does not match the image size.')
  const palette = quantize(rgba, colors, { format: 'rgba4444' })
  return encodeIndexedPng(applyPalette(rgba, palette, 'rgba4444'), palette, width, height)
}

export interface PngJob {
  rgba: ArrayBuffer
  width: number
  height: number
  colors: number
}

export type PngResult = { png: ArrayBuffer } | { error: string }
