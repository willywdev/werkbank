import { describe, expect, it } from 'vitest'
import {
  IMAGE_MAX_PIXELS, encoderQuality, outputFilename, sniffImageType, svgIntrinsicSize, targetSize
} from '../app/utils/image'

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap(p => (typeof p === 'string' ? [...p].map(c => c.charCodeAt(0)) : p)))

describe('sniffImageType', () => {
  it('recognises common formats by their signature', () => {
    expect(sniffImageType(bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png')
    expect(sniffImageType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg')
    expect(sniffImageType(bytes('GIF89a'))).toBe('gif')
    expect(sniffImageType(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))).toBe('webp')
    expect(sniffImageType(bytes('BM', new Array(30).fill(0)))).toBe('bmp')
    expect(sniffImageType(bytes([0, 0, 1, 0, 1, 0]))).toBe('ico')
    expect(sniffImageType(bytes([0, 0, 0, 0x1c], 'ftypavif'))).toBe('avif')
    expect(sniffImageType(bytes([0, 0, 0, 0x18], 'ftypheic'))).toBe('heic')
    expect(sniffImageType(bytes('II*\0'))).toBe('tiff')
  })

  it('recognises SVG with prolog, comments and BOM', () => {
    const enc = new TextEncoder()
    expect(sniffImageType(enc.encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe('svg')
    expect(sniffImageType(enc.encode('\uFEFF<?xml version="1.0"?>\n<!-- logo -->\n<svg width="1">'))).toBe('svg')
    expect(sniffImageType(enc.encode('<html><svg></svg></html>'))).toBeUndefined()
    expect(sniffImageType(enc.encode('hello'))).toBeUndefined()
  })
})

describe('svgIntrinsicSize', () => {
  it('uses width/height, falling back to the viewBox', () => {
    expect(svgIntrinsicSize('<svg width="120" height="40px">')).toEqual({ width: 120, height: 40 })
    expect(svgIntrinsicSize('<svg viewBox="0 0 24 12">')).toEqual({ width: 24, height: 12 })
    expect(svgIntrinsicSize('<svg width="48" viewBox="0,0,24,12">')).toEqual({ width: 48, height: 24 })
    expect(svgIntrinsicSize('<svg width="100%" height="100%" viewBox="0 0 10 20">')).toEqual({ width: 10, height: 20 })
    expect(svgIntrinsicSize('<svg width="100%">')).toBeUndefined()
    expect(svgIntrinsicSize('<div>')).toBeUndefined()
  })
})

describe('targetSize', () => {
  it('keeps the size by default and fits without upscaling', () => {
    expect(targetSize(4000, 3000, { mode: 'none' })).toEqual({ width: 4000, height: 3000 })
    expect(targetSize(4000, 3000, { mode: 'fit', maxWidth: 1920 })).toEqual({ width: 1920, height: 1440 })
    expect(targetSize(4000, 3000, { mode: 'fit', maxWidth: 1920, maxHeight: 1000 })).toEqual({ width: 1333, height: 1000 })
    expect(targetSize(800, 600, { mode: 'fit', maxWidth: 1920 })).toEqual({ width: 800, height: 600 })
  })

  it('scales by percent and never goes below one pixel', () => {
    expect(targetSize(1000, 500, { mode: 'scale', percent: 50 })).toEqual({ width: 500, height: 250 })
    expect(targetSize(10, 1, { mode: 'scale', percent: 10 })).toEqual({ width: 1, height: 1 })
    expect(() => targetSize(10, 10, { mode: 'scale', percent: 0 })).toThrow(/scale/)
  })

  it('refuses huge outputs and images without size', () => {
    expect(() => targetSize(10000, 10000, { mode: 'none' })).toThrow(/megapixels/)
    expect(() => targetSize(10000, 10000, { mode: 'fit', maxWidth: 5000 })).not.toThrow()
    expect(IMAGE_MAX_PIXELS).toBe(50_000_000)
    expect(() => targetSize(0, 10, { mode: 'none' })).toThrow(/no size/)
  })
})

describe('naming and quality', () => {
  it('replaces the extension', () => {
    expect(outputFilename('holiday.photo.HEIC', 'webp')).toBe('holiday.photo.webp')
    expect(outputFilename('scan', 'jpeg')).toBe('scan.jpg')
    expect(outputFilename('.png', 'png')).toBe('image.png')
  })

  it('maps quality percent to the encoder range', () => {
    expect(encoderQuality(85)).toBe(0.85)
    expect(encoderQuality(0)).toBe(0.01)
    expect(encoderQuality(150)).toBe(1)
  })
})
