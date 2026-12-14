import type { PDFDict, PDFObject } from 'pdf-lib'
import { loadPdfDocument } from './pdfsign'

/**
 * Makes PDFs smaller by re-encoding their JPEG photos at a lower resolution
 * and quality. Text, vector graphics and fonts stay untouched, so the text
 * remains sharp and selectable. The actual re-encoding is passed in, because
 * it needs a browser canvas.
 */

export interface CompressPreset {
  id: 'light' | 'medium' | 'strong'
  label: string
  /** Longest side of an image in pixels after compression. */
  maxSide: number
  /** JPEG quality, 0–1. */
  quality: number
}

export const COMPRESS_PRESETS: CompressPreset[] = [
  { id: 'light', label: 'Light', maxSide: 3000, quality: 0.85 },
  { id: 'medium', label: 'Medium', maxSide: 2000, quality: 0.72 },
  { id: 'strong', label: 'Strong', maxSide: 1200, quality: 0.55 }
]

export interface JpegImage {
  bytes: Uint8Array
  width: number
  height: number
}

/** Re-encodes a JPEG; returns undefined if it cannot. The result is always RGB. */
export type Recompress = (image: JpegImage) => Promise<JpegImage | undefined>

export interface CompressResult {
  bytes: Uint8Array
  /** Image objects in the file. */
  images: number
  /** JPEG images that were re-encoded because that made them smaller. */
  replaced: number
}

/** A replacement must save at least this share of an image, otherwise the original stays. */
const MIN_SAVING = 0.1

export async function compressPdf(data: Uint8Array, recompress: Recompress, onProgress?: (done: number, total: number) => void): Promise<CompressResult> {
  const { PDFArray, PDFBool, PDFName, PDFNumber, PDFRawStream } = await import('pdf-lib')
  const doc = await loadPdfDocument(data)
  const context = doc.context
  const lookup = (obj: PDFObject | undefined) => (obj ? context.lookup(obj) : undefined)
  const get = (dict: PDFDict, key: string) => lookup(dict.get(PDFName.of(key)))
  const num = (obj: PDFObject | undefined) => (obj instanceof PDFNumber ? obj.asNumber() : undefined)

  /** Colour channels of an 8-bit RGB or grey JPEG; undefined for everything else (CMYK, Lab, indexed, masks …). */
  function jpegChannels(dict: PDFDict): 1 | 3 | undefined {
    if (dict.has(PDFName.of('Decode')) || get(dict, 'ImageMask') === PDFBool.True || num(get(dict, 'BitsPerComponent')) !== 8) return undefined
    const filter = get(dict, 'Filter')
    const filters = filter instanceof PDFArray ? filter.asArray().map(lookup) : [filter]
    if (filters.length !== 1 || filters[0] !== PDFName.of('DCTDecode')) return undefined
    const space = get(dict, 'ColorSpace')
    if (space === PDFName.of('DeviceRGB')) return 3
    if (space === PDFName.of('DeviceGray')) return 1
    if (space instanceof PDFArray && lookup(space.get(0)) === PDFName.of('ICCBased')) {
      const profile = lookup(space.get(1))
      const n = profile instanceof PDFRawStream ? num(get(profile.dict, 'N')) : undefined
      return n === 1 || n === 3 ? n : undefined
    }
    return undefined
  }

  const images = context.enumerateIndirectObjects().flatMap(([ref, obj]) =>
    obj instanceof PDFRawStream && get(obj.dict, 'Subtype') === PDFName.of('Image') ? [{ ref, stream: obj }] : [])
  const candidates = images.flatMap((image) => {
    const channels = jpegChannels(image.stream.dict)
    return channels ? [{ ...image, channels }] : []
  })

  let replaced = 0
  for (const [index, { ref, stream, channels }] of candidates.entries()) {
    const width = num(get(stream.dict, 'Width'))
    const height = num(get(stream.dict, 'Height'))
    const result = width && height ? await recompress({ bytes: stream.contents, width, height }).catch(() => undefined) : undefined
    if (result && result.bytes.length <= stream.contents.length * (1 - MIN_SAVING)) {
      const dict = stream.dict.clone(context)
      dict.set(PDFName.of('Width'), PDFNumber.of(result.width))
      dict.set(PDFName.of('Height'), PDFNumber.of(result.height))
      // The canvas encoder writes colour JPEGs, so grey images get an RGB colour space.
      if (channels === 1) dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'))
      context.assign(ref, PDFRawStream.of(dict, result.bytes))
      replaced++
    }
    onProgress?.(index + 1, candidates.length)
  }

  return { bytes: await doc.save({ useObjectStreams: true }), images: images.length, replaced }
}

/** Output size for an image whose longest side may be at most `maxSide`; never enlarges. */
export function shrinkTo(width: number, height: number, maxSide: number): { width: number, height: number } {
  const factor = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) }
}
