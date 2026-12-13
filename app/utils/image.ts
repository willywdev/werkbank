export type OutputFormat = 'png' | 'jpeg' | 'webp'

export interface OutputFormatInfo {
  id: OutputFormat
  label: string
  mime: string
  extension: string
  lossy: boolean
  transparency: boolean
}

export const OUTPUT_FORMATS: OutputFormatInfo[] = [
  { id: 'png', label: 'PNG', mime: 'image/png', extension: 'png', lossy: false, transparency: true },
  { id: 'jpeg', label: 'JPEG', mime: 'image/jpeg', extension: 'jpg', lossy: true, transparency: false },
  { id: 'webp', label: 'WebP', mime: 'image/webp', extension: 'webp', lossy: true, transparency: true }
]

export function findFormat(id: OutputFormat): OutputFormatInfo {
  return OUTPUT_FORMATS.find(f => f.id === id)!
}

export const IMAGE_MAX_FILE_BYTES = 50 * 1024 * 1024
export const IMAGE_MAX_FILES = 50
/** Larger canvases fail in some browsers and would need several hundred MB of memory. */
export const IMAGE_MAX_PIXELS = 50_000_000

export type InputType = 'png' | 'jpeg' | 'gif' | 'webp' | 'bmp' | 'ico' | 'avif' | 'svg' | 'tiff' | 'heic'

/** Input types that browsers cannot decode, or only some of them. */
export const UNSUPPORTED_INPUT: Partial<Record<InputType, string>> = {
  heic: 'HEIC/HEIF photos cannot be decoded by most browsers. Export them as JPEG on the device first.',
  tiff: 'TIFF images can only be decoded by Safari.'
}

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length))

/** Detects the image type from the first bytes instead of trusting the file name. */
export function sniffImageType(bytes: Uint8Array): InputType | undefined {
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG') return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return 'gif'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  if (ascii(bytes, 0, 2) === 'BM' && bytes.length >= 26) return 'bmp'
  if (bytes.length >= 6 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return 'ico'
  if (ascii(bytes, 0, 4) === 'II*\0' || ascii(bytes, 0, 4) === 'MM\0*') return 'tiff'
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const brand = ascii(bytes, 8, 4)
    if (brand === 'avif' || brand === 'avis') return 'avif'
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) return 'heic'
  }
  const head = new TextDecoder().decode(bytes.subarray(0, 1024)).replace(/^\uFEFF/, '').trimStart()
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head)) return 'svg'
  return undefined
}

function svgLength(value: string | undefined): number | undefined {
  if (!value) return undefined
  const match = /^\s*(\d+(?:\.\d+)?)\s*(px)?\s*$/i.exec(value)
  return match ? Number(match[1]) : undefined
}

/**
 * Size of an SVG from its width/height attributes or its viewBox. SVGs without
 * one have no intrinsic size and cannot be rasterised reliably.
 */
export function svgIntrinsicSize(svg: string): { width: number, height: number } | undefined {
  const tag = /<svg\b[^>]*>/i.exec(svg)?.[0]
  if (!tag) return undefined
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1]
  const width = svgLength(attr('width'))
  const height = svgLength(attr('height'))
  const viewBox = attr('viewBox')?.trim().split(/[\s,]+/).map(Number)
  const vb = viewBox && viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2]! > 0 && viewBox[3]! > 0
    ? { width: viewBox[2]!, height: viewBox[3]! }
    : undefined
  if (width && height) return { width, height }
  if (vb && width) return { width, height: (width * vb.height) / vb.width }
  if (vb && height) return { width: (height * vb.width) / vb.height, height }
  return vb
}

export type ResizeOptions
  = | { mode: 'none' }
    | { mode: 'fit', maxWidth?: number, maxHeight?: number }
    | { mode: 'scale', percent: number }

/** Output size in whole pixels. “fit” only ever shrinks, keeping the aspect ratio. */
export function targetSize(width: number, height: number, resize: ResizeOptions): { width: number, height: number } {
  if (!(width > 0 && height > 0)) throw new Error('The image has no size.')
  let factor = 1
  if (resize.mode === 'fit') {
    const limits = [
      resize.maxWidth && resize.maxWidth > 0 ? resize.maxWidth / width : Infinity,
      resize.maxHeight && resize.maxHeight > 0 ? resize.maxHeight / height : Infinity
    ]
    factor = Math.min(1, ...limits)
  } else if (resize.mode === 'scale') {
    if (!(resize.percent > 0 && resize.percent <= 1000)) throw new Error('The scale must be between 1 and 1000 %.')
    factor = resize.percent / 100
  }
  const size = { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) }
  if (size.width * size.height > IMAGE_MAX_PIXELS) {
    throw new Error(`The result would be ${size.width} × ${size.height} pixels; at most ${IMAGE_MAX_PIXELS / 1e6} megapixels are supported.`)
  }
  return size
}

/** “holiday.photo.HEIC” → “holiday.photo.webp” */
export function outputFilename(original: string, format: OutputFormat): string {
  const base = original.replace(/\.[a-z0-9]{1,5}$/i, '') || 'image'
  return `${base}.${findFormat(format).extension}`
}

/** Quality in percent (1–100) to the 0–1 value canvas encoders expect. */
export function encoderQuality(percent: number): number {
  return Math.min(1, Math.max(0.01, Math.round(percent) / 100))
}
