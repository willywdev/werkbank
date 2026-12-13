/** Quelle für kryptografisch sichere Zufallsbytes, austauschbar für Tests. */
export type RandomSource = (buffer: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>

export const cryptoRandom: RandomSource = buffer => globalThis.crypto.getRandomValues(buffer)

const UINT32_RANGE = 2 ** 32

/**
 * Gleichverteilte Ganzzahl in [0, max) aus crypto.getRandomValues.
 * Rejection Sampling verhindert den Modulo-Bias.
 */
export function randomInt(max: number, random: RandomSource = cryptoRandom): number {
  if (!Number.isInteger(max) || max <= 0 || max > UINT32_RANGE) {
    throw new RangeError(`Ungültige Obergrenze: ${max}`)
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

/** Mischt eine Kopie des Arrays (Fisher-Yates) mit sicherem Zufall. */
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
