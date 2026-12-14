/** Builds a PDF with one image per page. */

export type PageSizeId = 'fit' | 'a4' | 'letter'
export type Orientation = 'auto' | 'portrait' | 'landscape'

/** Portrait sizes in PDF points (1/72 inch). */
const PAGE_SIZES: Record<Exclude<PageSizeId, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792]
}

/** Pixels to points for “page = image size”, assuming 96 pixels per inch. */
const PX_TO_PT = 0.75

export interface LayoutOptions {
  size: PageSizeId
  orientation: Orientation
  /** Margin on every side, in points. */
  margin: number
}

export interface PageLayout {
  pageWidth: number
  pageHeight: number
  x: number
  y: number
  width: number
  height: number
}

/** Page size and the image's place on it: scaled to fit inside the margins and centred. */
export function layoutPage(imageWidth: number, imageHeight: number, options: LayoutOptions): PageLayout {
  if (!(imageWidth > 0 && imageHeight > 0)) throw new Error('The image has no size.')
  const margin = Math.max(0, options.margin)
  if (options.size === 'fit') {
    const width = imageWidth * PX_TO_PT
    const height = imageHeight * PX_TO_PT
    return { pageWidth: width + 2 * margin, pageHeight: height + 2 * margin, x: margin, y: margin, width, height }
  }
  const [short, long] = PAGE_SIZES[options.size]
  const landscape = options.orientation === 'landscape' || (options.orientation === 'auto' && imageWidth > imageHeight)
  const pageWidth = landscape ? long : short
  const pageHeight = landscape ? short : long
  const boxWidth = pageWidth - 2 * margin
  const boxHeight = pageHeight - 2 * margin
  if (boxWidth <= 0 || boxHeight <= 0) throw new Error('The margin is larger than the page.')
  const factor = Math.min(boxWidth / imageWidth, boxHeight / imageHeight)
  const width = imageWidth * factor
  const height = imageHeight * factor
  return { pageWidth, pageHeight, x: (pageWidth - width) / 2, y: (pageHeight - height) / 2, width, height }
}

export interface PdfImage {
  bytes: Uint8Array
  type: 'jpeg' | 'png'
}

export async function imagesToPdf(images: PdfImage[], options: LayoutOptions): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  for (const image of images) {
    const embedded = image.type === 'jpeg' ? await doc.embedJpg(image.bytes) : await doc.embedPng(image.bytes)
    const layout = layoutPage(embedded.width, embedded.height, options)
    const page = doc.addPage([layout.pageWidth, layout.pageHeight])
    page.drawImage(embedded, { x: layout.x, y: layout.y, width: layout.width, height: layout.height })
  }
  return doc.save()
}

/**
 * EXIF orientation of a JPEG (1–8), 1 when there is none. Phones store photos
 * sideways and set this tag; a PDF would show them sideways, so such photos
 * are redrawn upright first.
 */
export function jpegOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1
  let offset = 2
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset)
    const length = view.getUint16(offset + 2)
    if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return 1
    if (marker === 0xffe1 && offset + 10 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966) {
      const tiff = offset + 10
      if (tiff + 8 > view.byteLength) return 1
      const little = view.getUint16(tiff) === 0x4949
      const ifd = tiff + view.getUint32(tiff + 4, little)
      if (ifd + 2 > view.byteLength) return 1
      const entries = view.getUint16(ifd, little)
      for (let i = 0; i < entries; i++) {
        const entry = ifd + 2 + i * 12
        if (entry + 12 > view.byteLength) return 1
        if (view.getUint16(entry, little) === 0x0112) {
          const value = view.getUint16(entry + 8, little)
          return value >= 1 && value <= 8 ? value : 1
        }
      }
      return 1
    }
    offset += 2 + length
  }
  return 1
}
