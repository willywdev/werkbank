import { describe, expect, it } from 'vitest'
import { maskToRgba, toInputTensor } from '../app/utils/bgremove'

describe('toInputTensor', () => {
  it('writes planar channels normalised like the reference implementation', () => {
    // 2 × 2 image: white, black, red, grey (alpha is ignored).
    const rgba = new Uint8ClampedArray([255, 255, 255, 0, 0, 0, 0, 255, 255, 0, 0, 255, 51, 51, 51, 255])
    const t = toInputTensor(rgba, 2)
    expect(t).toHaveLength(12)
    expect(t[0]).toBeCloseTo((1 - 0.485) / 0.229) // red channel, white pixel
    expect(t[1]).toBeCloseTo(-0.485 / 0.229) // red channel, black pixel
    expect(t[4 + 2]).toBeCloseTo(-0.456 / 0.224) // green channel, red pixel
    expect(t[8 + 3]).toBeCloseTo((0.2 - 0.406) / 0.225) // blue channel, grey pixel
  })

  it('rejects data of the wrong size', () => {
    expect(() => toInputTensor(new Uint8ClampedArray(8), 2)).toThrow(RangeError)
  })
})

describe('maskToRgba', () => {
  it('stretches the prediction to the full alpha range', () => {
    const rgba = maskToRgba(new Float32Array([-2, 2, 0, -2]), 2)
    expect([rgba[3], rgba[7], rgba[11], rgba[15]]).toEqual([0, 255, 128, 0])
    expect(rgba[0]).toBe(0)
  })

  it('handles a flat prediction', () => {
    expect(maskToRgba(new Float32Array(4).fill(0.5), 2)[3]).toBe(0)
  })
})
