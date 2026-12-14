import { describe, expect, it } from 'vitest'
import { alphaBounds, paperToAlpha } from '../app/utils/signature'

function image(width: number, height: number, opaque: [number, number][]) {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (const [x, y] of opaque) rgba[(y * width + x) * 4 + 3] = 255
  return rgba
}

describe('alphaBounds', () => {
  it('finds the drawn area and adds padding inside the image', () => {
    expect(alphaBounds(image(10, 10, [[2, 3], [5, 7]]), 10, 10)).toEqual({ x: 2, y: 3, width: 4, height: 5 })
    expect(alphaBounds(image(10, 10, [[0, 0], [9, 9]]), 10, 10, 4)).toEqual({ x: 0, y: 0, width: 10, height: 10 })
  })

  it('returns nothing for an empty canvas', () => {
    expect(alphaBounds(image(5, 5, []), 5, 5)).toBeUndefined()
  })
})

describe('paperToAlpha', () => {
  it('clears white paper, keeps dark ink and fades the edge', () => {
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 20, 20, 60, 255, 160, 160, 160, 255])
    paperToAlpha(rgba)
    expect([rgba[3], rgba[7], rgba[11]]).toEqual([0, 255, 128])
  })
})
