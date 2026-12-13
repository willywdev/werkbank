/** Source of cryptographically secure random values, replaceable in tests. */
export type RandomSource = (buffer: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>

export const cryptoRandom: RandomSource = buffer => globalThis.crypto.getRandomValues(buffer)

const UINT32_RANGE = 2 ** 32

/**
 * Uniformly distributed integer in [0, max) from crypto.getRandomValues.
 * Rejection sampling avoids modulo bias.
 */
export function randomInt(max: number, random: RandomSource = cryptoRandom): number {
  if (!Number.isInteger(max) || max <= 0 || max > UINT32_RANGE) {
    throw new RangeError(`Invalid upper bound: ${max}`)
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % max)
  const buffer = new Uint32Array(1)
  for (;;) {
    const value = random(buffer)[0]!
    if (value < limit) {
      return value % max
    }
  }
}

/** Shuffles a copy of the array (Fisher–Yates) using secure randomness. */
export function secureShuffle<T>(items: readonly T[], random: RandomSource = cryptoRandom): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, random)
    const tmp = result[i]!
    result[i] = result[j]!
    result[j] = tmp
  }
  return result
}
