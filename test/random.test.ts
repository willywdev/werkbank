import { describe, expect, it } from 'vitest'
import { randomInt, secureShuffle, type RandomSource } from '../app/utils/random'

/** Liefert nacheinander die vorgegebenen Werte. */
function sequence(values: number[]): RandomSource {
  let i = 0
  return (buffer) => {
    buffer[0] = values[i++ % values.length]!
    return buffer
  }
}

describe('randomInt', () => {
  it('liefert Werte im Bereich', () => {
    for (let i = 0; i < 500; i++) {
      const value = randomInt(7)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(7)
    }
  })

  it('verwirft Werte oberhalb der Grenze (kein Modulo-Bias)', () => {
    // 2^32 % 3 = 1, also ist 2^32 - 1 der einzige verworfene Wert
    expect(randomInt(3, sequence([2 ** 32 - 1, 5]))).toBe(2)
  })

  it('wirft bei ungültiger Obergrenze', () => {
    expect(() => randomInt(0)).toThrow(RangeError)
    expect(() => randomInt(1.5)).toThrow(RangeError)
    expect(() => randomInt(-3)).toThrow(RangeError)
  })
})

describe('secureShuffle', () => {
  it('behält alle Elemente und verändert das Original nicht', () => {
    const input = [1, 2, 3, 4, 5]
    const result = secureShuffle(input)
    expect([...result].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })

  it('kommt mit leeren Arrays klar', () => {
    expect(secureShuffle([])).toEqual([])
  })
})
