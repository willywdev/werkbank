import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { encodeIndexedPng } from '../app/utils/pngquant'
import { applyBoxes, blockSize, boxFromPoints, fillBlack, pixelate, rasterPagesToPdf, toPixelRect, type Pixels } from '../app/utils/redact'

function image(width: number, height: number, fill: (x: number, y: number) => number): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      data.set([fill(x, y), fill(x, y), fill(x, y), 255], i)
    }
  }
  return { data, width, height }
}

const at = (p: Pixels, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)]

describe('toPixelRect', () => {
  it('rounds outwards so partly covered edge pixels are included', () => {
    expect(toPixelRect({ x: 0.105, y: 0.2, width: 0.29, height: 0.301 }, 100, 10)).toEqual({ x: 10, y: 2, width: 30, height: 4 })
  })

  it('clamps to the image', () => {
    expect(toPixelRect({ x: -0.5, y: 0.9, width: 2, height: 0.5 }, 10, 10)).toEqual({ x: 0, y: 9, width: 10, height: 1 })
  })
})

describe('boxFromPoints', () => {
  it('accepts corners in any order and clamps them', () => {
    expect(boxFromPoints(0.8, 0.6, 0.2, -0.1)).toEqual({ x: 0.2, y: 0, width: 0.6000000000000001, height: 0.6 })
  })
})

describe('fillBlack', () => {
  it('replaces every pixel of the rectangle and nothing else', () => {
    const p = image(4, 4, () => 200)
    fillBlack(p, { x: 1, y: 1, width: 2, height: 2 })
    expect(at(p, 1, 1)).toEqual([0, 0, 0, 255])
    expect(at(p, 2, 2)).toEqual([0, 0, 0, 255])
    expect(at(p, 0, 0)).toEqual([200, 200, 200, 255])
    expect(at(p, 3, 3)).toEqual([200, 200, 200, 255])
  })

  it('makes transparent pixels opaque, so nothing hides behind the alpha channel', () => {
    const p = image(2, 1, () => 90)
    p.data[3] = 0
    fillBlack(p, { x: 0, y: 0, width: 1, height: 1 })
    expect(at(p, 0, 0)).toEqual([0, 0, 0, 255])
  })
})

describe('pixelate', () => {
  it('turns each block into its average colour', () => {
    const p = image(4, 2, x => (x % 2 ? 100 : 0))
    pixelate(p, { x: 0, y: 0, width: 4, height: 2 }, 2)
    for (let x = 0; x < 4; x++) expect(at(p, x, 0)[0]).toBe(50)
  })

  it('handles blocks cut off by the rectangle edge', () => {
    const p = image(3, 1, x => x * 10)
    pixelate(p, { x: 0, y: 0, width: 3, height: 1 }, 2)
    expect(at(p, 0, 0)[0]).toBe(5)
    expect(at(p, 2, 0)[0]).toBe(20)
  })
})

describe('applyBoxes', () => {
  it('uses black boxes for redact and averages for pixelate', () => {
    const box = { x: 0, y: 0, width: 0.5, height: 1 }
    const redacted = image(8, 8, () => 255)
    applyBoxes(redacted, [box], 'redact', 1)
    expect(at(redacted, 3, 7)).toEqual([0, 0, 0, 255])
    expect(at(redacted, 4, 0)).toEqual([255, 255, 255, 255])

    const pixelated = image(8, 8, () => 255)
    applyBoxes(pixelated, [box], 'pixelate', 1)
    expect(at(pixelated, 3, 7)).toEqual([255, 255, 255, 255])
  })

  it('has a minimum block size', () => {
    expect(blockSize(100, 50, 1)).toBe(4)
    expect(blockSize(2000, 1000, 1.5)).toBe(30)
  })
})

describe('rasterPagesToPdf', () => {
  it('writes only pictures, no text and no metadata', async () => {
    const png = await encodeIndexedPng(new Uint8Array(4), [[0, 0, 0]], 2, 2)
    const bytes = await rasterPagesToPdf([{ bytes: png, type: 'png', widthPt: 595, heightPt: 842 }])
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    expect(doc.getPageCount()).toBe(1)
    expect(doc.getPage(0).getSize()).toEqual({ width: 595, height: 842 })
    expect(doc.getProducer()).toBeUndefined()
    expect(doc.getCreationDate()).toBeUndefined()
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text).not.toMatch(/\/Font|\/Info|pdf-lib/)
  })
})
