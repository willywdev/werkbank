import { deflateSync, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { crc32, encodeIndexedPng, quantizePng } from '../app/utils/pngquant'

/** Splits a PNG into its chunks and checks every CRC. */
function chunks(png: Uint8Array): Map<string, Uint8Array> {
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const view = new DataView(png.buffer, png.byteOffset)
  const found = new Map<string, Uint8Array>()
  for (let offset = 8; offset < png.length;) {
    const length = view.getUint32(offset)
    const type = new TextDecoder().decode(png.subarray(offset + 4, offset + 8))
    expect(view.getUint32(offset + 8 + length)).toBe(crc32(png.subarray(offset + 4, offset + 8 + length)))
    found.set(type, png.subarray(offset + 8, offset + 8 + length))
    offset += 12 + length
  }
  return found
}

/** A gradient with some noise, like a photo, and a half-transparent stripe. */
function photo(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4)
  let seed = 1
  const noise = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % 24) - 12
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rgba.set([(x * 255) / width + noise(), (y * 255) / height + noise(), 128 + noise(), y < 4 ? 128 : 255], (y * width + x) * 4)
    }
  }
  return rgba
}

describe('crc32', () => {
  it('matches the reference check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
})

describe('encodeIndexedPng', () => {
  it('writes header, palette, transparency and filtered rows', async () => {
    const png = await encodeIndexedPng(new Uint8Array([0, 1, 1, 0]), [[255, 0, 0], [0, 0, 255, 0]], 2, 2)
    const c = chunks(png)
    expect([...c.get('IHDR')!]).toEqual([0, 0, 0, 2, 0, 0, 0, 2, 8, 3, 0, 0, 0])
    expect([...c.get('PLTE')!]).toEqual([255, 0, 0, 0, 0, 255])
    expect([...c.get('tRNS')!]).toEqual([255, 0])
    expect([...inflateSync(c.get('IDAT')!)]).toEqual([0, 0, 1, 0, 1, 0])
    expect(c.has('IEND')).toBe(true)
  })

  it('leaves out tRNS for opaque palettes and validates input', async () => {
    expect(chunks(await encodeIndexedPng(new Uint8Array(1), [[1, 2, 3, 255]], 1, 1)).has('tRNS')).toBe(false)
    await expect(encodeIndexedPng(new Uint8Array(3), [[0, 0, 0]], 2, 2)).rejects.toThrow('does not match')
  })
})

describe('quantizePng', () => {
  it('reduces to the requested number of colours and is much smaller than the raw pixels', async () => {
    const rgba = photo(64, 64)
    const c = chunks(await quantizePng(rgba, 64, 64, 32))
    expect(c.get('PLTE')!.length / 3).toBeLessThanOrEqual(32)
    expect(c.has('tRNS')).toBe(true)
    expect(inflateSync(c.get('IDAT')!).length).toBe(65 * 64)
    expect(c.get('IDAT')!.length).toBeLessThan(deflateSync(Buffer.from(rgba)).length)
  })

  it('validates the colour count', async () => {
    await expect(quantizePng(photo(4, 4), 4, 4, 1)).rejects.toThrow(RangeError)
  })
})
