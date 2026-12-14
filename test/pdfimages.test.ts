import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { encodeIndexedPng } from '../app/utils/pngquant'
import { compressPdf, shrinkTo } from '../app/utils/pdfcompress'
import { imagesToPdf, jpegOrientation, layoutPage } from '../app/utils/imagestopdf'

describe('layoutPage', () => {
  it('uses the image size at 96 dpi plus margins for “fit”', () => {
    expect(layoutPage(800, 600, { size: 'fit', orientation: 'auto', margin: 10 }))
      .toEqual({ pageWidth: 620, pageHeight: 470, x: 10, y: 10, width: 600, height: 450 })
  })

  it('fits and centres the image on A4, turning the page for wide images', () => {
    const wide = layoutPage(2000, 1000, { size: 'a4', orientation: 'auto', margin: 0 })
    expect([wide.pageWidth, wide.pageHeight]).toEqual([841.89, 595.28])
    expect(wide.width).toBeCloseTo(841.89)
    expect(wide.y).toBeCloseTo((595.28 - 420.945) / 2)
    const forced = layoutPage(2000, 1000, { size: 'letter', orientation: 'portrait', margin: 36 })
    expect([forced.pageWidth, forced.pageHeight, forced.width, forced.x]).toEqual([612, 792, 540, 36])
  })

  it('rejects margins that leave no room', () => {
    expect(() => layoutPage(10, 10, { size: 'a4', orientation: 'auto', margin: 400 })).toThrow('margin')
  })
})

describe('jpegOrientation', () => {
  const exif = (orientation: number, little: boolean) => {
    const u16 = (v: number) => (little ? [v & 0xff, v >> 8] : [v >> 8, v & 0xff])
    const u32 = (v: number) => (little ? [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, v >>> 24] : [v >>> 24, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff])
    const tiff = [...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0, ...u32(0)]
    const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
    return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, ...u16be(app1.length + 2), ...app1, 0xff, 0xda, 0, 2])
  }
  const u16be = (v: number) => [v >> 8, v & 0xff]

  it('reads the tag in both byte orders', () => {
    expect(jpegOrientation(exif(6, true))).toBe(6)
    expect(jpegOrientation(exif(8, false))).toBe(8)
  })

  it('defaults to 1 without EXIF or for other files', () => {
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBe(1)
    expect(jpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(1)
    expect(jpegOrientation(exif(6, true).slice(0, 20))).toBe(1)
  })
})

const png = (w: number, h: number) => encodeIndexedPng(new Uint8Array(w * h), [[200, 200, 200]], w, h)

describe('imagesToPdf', () => {
  it('creates one page per image', async () => {
    const out = await imagesToPdf([{ bytes: await png(40, 20), type: 'png' }, { bytes: await png(10, 30), type: 'png' }], { size: 'fit', orientation: 'auto', margin: 0 })
    const doc = await PDFDocument.load(out)
    expect(doc.getPages().map(p => [p.getWidth(), p.getHeight()])).toEqual([[30, 15], [7.5, 22.5]])
  })
})

/** A PDF with a fake JPEG image object; compressPdf never decodes it itself. */
async function pdfWithJpeg(colorSpace: string, size = 5000): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.addPage()
  const image = doc.context.stream(new Uint8Array(size).fill(1), {
    Type: 'XObject', Subtype: 'Image', Width: 400, Height: 300, BitsPerComponent: 8, ColorSpace: colorSpace, Filter: 'DCTDecode'
  })
  doc.context.register(image)
  return doc.save({ useObjectStreams: false })
}

function imageDicts(doc: PDFDocument) {
  return doc.context.enumerateIndirectObjects()
    .map(([, obj]) => obj)
    .filter((obj): obj is PDFRawStream => obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image'))
}

describe('compressPdf', () => {
  it('replaces JPEGs that get smaller and updates their size', async () => {
    const result = await compressPdf(await pdfWithJpeg('DeviceGray'), async img => ({ bytes: new Uint8Array(100), ...shrinkTo(img.width, img.height, 200) }))
    expect([result.images, result.replaced]).toEqual([1, 1])
    const [image] = imageDicts(await PDFDocument.load(result.bytes))
    expect(image!.contents.length).toBe(100)
    expect(image!.dict.get(PDFName.of('Width'))!.toString()).toBe('200')
    expect(image!.dict.get(PDFName.of('ColorSpace'))).toBe(PDFName.of('DeviceRGB'))
  })

  it('keeps the original when the new image is not clearly smaller or fails', async () => {
    const same = await compressPdf(await pdfWithJpeg('DeviceRGB'), async img => ({ ...img, bytes: new Uint8Array(4800) }))
    expect(same.replaced).toBe(0)
    const failing = await compressPdf(await pdfWithJpeg('DeviceRGB'), async () => {
      throw new Error('decode failed')
    })
    expect(failing.replaced).toBe(0)
  })

  it('skips CMYK images', async () => {
    let calls = 0
    const result = await compressPdf(await pdfWithJpeg('DeviceCMYK'), async (img) => {
      calls++
      return img
    })
    expect([result.images, result.replaced, calls]).toEqual([1, 0, 0])
  })
})

describe('shrinkTo', () => {
  it('limits the longest side and never enlarges', () => {
    expect(shrinkTo(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 })
    expect(shrinkTo(800, 600, 2000)).toEqual({ width: 800, height: 600 })
  })
})
