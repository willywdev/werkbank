import { describe, expect, it } from 'vitest'
import { randomInt, secureShuffle, type RandomSource } from '../app/utils/random'

/** Returns the given values one after another. */
function sequence(values: number[]): RandomSource {
  let i = 0
  return (buffer) => {
    buffer[0] = values[i++ % values.length]!
    return buffer
  }
}

describe('randomInt', () => {
  it('returns values within range', () => {
    for (let i = 0; i < 500; i++) {
      const value = randomInt(7)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(7)
    }
  })

  it('rejects values above the limit (no modulo bias)', () => {
    // 2^32 % 3 = 1, so 2^32 - 1 is the only rejected value
    expect(randomInt(3, sequence([2 ** 32 - 1, 5]))).toBe(2)
  })

  it('throws on an invalid upper bound', () => {
    expect(() => randomInt(0)).toThrow(RangeError)
    expect(() => randomInt(1.5)).toThrow(RangeError)
    expect(() => randomInt(-3)).toThrow(RangeError)
  })
})

describe('secureShuffle', () => {
  it('keeps all elements and does not modify the original', () => {
    const input = [1, 2, 3, 4, 5]
    const result = secureShuffle(input)
    expect([...result].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })

  it('handles empty arrays', () => {
    expect(secureShuffle([])).toEqual([])
  })
})
