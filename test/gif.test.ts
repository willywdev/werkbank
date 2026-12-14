import { describe, expect, it } from 'vitest'
import { GifBuilder, framePlan, gifSize, sharedPalette } from '../app/utils/gif'

function frame(width: number, height: number, moving: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let p = 0; p < width * height; p++) {
    const x = p % width
    rgba.set(x === moving ? [255, 0, 0, 255] : [(x * 20) % 256, 90, 160, 255], p * 4)
  }
  return rgba
}

const isGif = (bytes: Uint8Array) => new TextDecoder().decode(bytes.subarray(0, 6)) === 'GIF89a' && bytes.at(-1) === 0x3b

describe('GifBuilder', () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame(32, 32, i))

  it('writes a valid GIF with a palette per frame', () => {
    const gif = new GifBuilder({ width: 32, height: 32, colors: 256, sharedPalette: false, skipUnchanged: false })
    frames.forEach(f => gif.addFrame(f, 40))
    expect(gif.frameCount).toBe(10)
    expect(isGif(gif.finish())).toBe(true)
  })

  it('is smaller with a shared palette and only the changed pixels', () => {
    const full = new GifBuilder({ width: 32, height: 32, colors: 256, sharedPalette: false, skipUnchanged: false })
    const palette = sharedPalette(frames[0]!, 64)
    const small = new GifBuilder({ width: 32, height: 32, colors: 64, sharedPalette: true, skipUnchanged: true }, palette)
    frames.forEach((f) => {
      full.addFrame(f, 80)
      small.addFrame(f, 80)
    })
    const compressed = small.finish()
    expect(isGif(compressed)).toBe(true)
    expect(compressed.length).toBeLessThan(full.finish().length)
  })

  it('validates frames and settings', () => {
    expect(() => new GifBuilder({ width: 4, height: 4, colors: 1, sharedPalette: false, skipUnchanged: false })).toThrow(RangeError)
    expect(() => new GifBuilder({ width: 4, height: 4, colors: 16, sharedPalette: true, skipUnchanged: true })).toThrow('palette')
    const gif = new GifBuilder({ width: 4, height: 4, colors: 16, sharedPalette: false, skipUnchanged: false })
    expect(() => gif.addFrame(new Uint8ClampedArray(8), 40)).toThrow('does not match')
    expect(() => gif.finish()).toThrow('no frames')
  })
})

describe('framePlan', () => {
  it('spreads frames evenly and keeps the total length in whole hundredths', () => {
    const plan = framePlan(1, 2, 12)
    expect(plan).toHaveLength(12)
    expect(plan[0]!.time).toBe(1)
    expect(plan.reduce((sum, f) => sum + f.delay, 0)).toBe(1000)
    expect(new Set(plan.map(f => f.delay))).toEqual(new Set([80, 90]))
  })

  it('rejects impossible ranges and huge clips', () => {
    expect(() => framePlan(2, 1, 10)).toThrow('after the start')
    expect(() => framePlan(0, 100, 25)).toThrow('limit')
  })
})

describe('gifSize', () => {
  it('scales down to the maximum width only', () => {
    expect(gifSize(1920, 1080, 480)).toEqual({ width: 480, height: 270 })
    expect(gifSize(320, 240, 480)).toEqual({ width: 320, height: 240 })
  })
})
