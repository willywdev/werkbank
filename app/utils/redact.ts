/**
 * Redaction and pixelation on raw RGBA pixels. Boxes are stored relative to
 * the page or image (0–1), so they stay in place at any render resolution.
 *
 * Both modes only ever produce new pixels: the output file is built from the
 * edited bitmap, never from the original file, so text layers, hidden
 * objects, metadata and earlier versions inside the file do not survive.
 */

export type RedactMode = 'pixelate' | 'redact'

/** A box relative to the page: 0,0 is the top left corner, 1,1 the bottom right. */
export interface RedactBox {
  x: number
  y: number
  width: number
  height: number
}

export interface PixelRect {
  x: number
  y: number
  width: number
  height: number
}

export interface Pixels {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Render resolution for PDF pages, in dots per inch. */
export const PDF_DPI = 200

/**
 * Pixel rectangle of a box. It is rounded outwards, so a partly covered pixel
 * at the edge is covered completely and no anti-aliased trace of a letter remains.
 */
export function toPixelRect(box: RedactBox, width: number, height: number): PixelRect {
  const left = Math.max(0, Math.floor(Math.min(box.x, box.x + box.width) * width))
  const top = Math.max(0, Math.floor(Math.min(box.y, box.y + box.height) * height))
  const right = Math.min(width, Math.ceil(Math.max(box.x, box.x + box.width) * width))
  const bottom = Math.min(height, Math.ceil(Math.max(box.y, box.y + box.height) * height))
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
}

/** RedactBox from two corner points (any order), clamped to the page. */
export function boxFromPoints(ax: number, ay: number, bx: number, by: number): RedactBox {
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  const x1 = clamp(Math.min(ax, bx))
  const y1 = clamp(Math.min(ay, by))
  return { x: x1, y: y1, width: clamp(Math.max(ax, bx)) - x1, height: clamp(Math.max(ay, by)) - y1 }
}

/** Overwrites every pixel of the rectangle with opaque black. */
export function fillBlack(pixels: Pixels, rect: PixelRect): void {
  const { data, width } = pixels
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    for (let x = rect.x; x < rect.x + rect.width; x++) {
      const i = (y * width + x) * 4
      data[i] = 0
      data[i + 1] = 0
      data[i + 2] = 0
      data[i + 3] = 255
    }
  }
}

/** Replaces each block of the rectangle with its average colour. */
export function pixelate(pixels: Pixels, rect: PixelRect, block: number): void {
  const { data, width } = pixels
  const size = Math.max(1, Math.round(block))
  for (let by = rect.y; by < rect.y + rect.height; by += size) {
    for (let bx = rect.x; bx < rect.x + rect.width; bx += size) {
      const endY = Math.min(by + size, rect.y + rect.height)
      const endX = Math.min(bx + size, rect.x + rect.width)
      const sum = [0, 0, 0, 0]
      for (let y = by; y < endY; y++) {
        for (let x = bx; x < endX; x++) {
          const i = (y * width + x) * 4
          for (let c = 0; c < 4; c++) sum[c]! += data[i + c]!
        }
      }
      const count = (endY - by) * (endX - bx)
      for (let y = by; y < endY; y++) {
        for (let x = bx; x < endX; x++) {
          const i = (y * width + x) * 4
          for (let c = 0; c < 4; c++) data[i + c] = Math.round(sum[c]! / count)
        }
      }
    }
  }
}

/** Block size in pixels for a strength in percent of the longer image side. */
export function blockSize(width: number, height: number, percent: number): number {
  return Math.max(4, Math.round((Math.max(width, height) * percent) / 100))
}

/** Applies all boxes of one page or image to its pixels. */
export function applyBoxes(pixels: Pixels, boxes: readonly RedactBox[], mode: RedactMode, strength: number): void {
  const block = blockSize(pixels.width, pixels.height, strength)
  for (const box of boxes) {
    const rect = toPixelRect(box, pixels.width, pixels.height)
    if (mode === 'redact') fillBlack(pixels, rect)
    else pixelate(pixels, rect, block)
  }
}

export interface RasterPage {
  /** JPEG or PNG bytes of the finished page. */
  bytes: Uint8Array
  type: 'jpeg' | 'png'
  /** Size of the original page in PDF points, so the new page prints the same. */
  widthPt: number
  heightPt: number
}

/**
 * Builds a new PDF that holds nothing but one picture per page: no text
 * layer, fonts, links, form fields, attachments, scripts or metadata.
 */
export async function rasterPagesToPdf(pages: readonly RasterPage[]): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib')
  // Without updateMetadata pdf-lib writes no producer, creator or dates.
  const doc = await PDFDocument.create({ updateMetadata: false })
  for (const page of pages) {
    const image = page.type === 'jpeg' ? await doc.embedJpg(page.bytes) : await doc.embedPng(page.bytes)
    doc.addPage([page.widthPt, page.heightPt]).drawImage(image, { x: 0, y: 0, width: page.widthPt, height: page.heightPt })
  }
  return doc.save()
}
