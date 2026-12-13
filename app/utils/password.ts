import { cryptoRandom, randomInt, secureShuffle, type RandomSource } from './random'

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!#$%&()*+,-./:;<=>?@[]^_{|}~'
} as const

export type CharsetName = keyof typeof CHARSETS

/** Zeichen, die sich in vielen Schriften leicht verwechseln lassen. */
export const AMBIGUOUS = 'Il1O0o|'

export const PASSWORD_MIN_LENGTH = 4
export const PASSWORD_MAX_LENGTH = 256

export interface PasswordOptions {
  length: number
  sets: CharsetName[]
  excludeAmbiguous?: boolean
}

function charsetFor(name: CharsetName, excludeAmbiguous: boolean): string {
  const chars = CHARSETS[name]
  return excludeAmbiguous ? [...chars].filter(c => !AMBIGUOUS.includes(c)).join('') : chars
}

/**
 * Erzeugt ein Passwort aus den gewählten Zeichenklassen. Aus jeder Klasse
 * kommt mindestens ein Zeichen, danach wird sicher gemischt.
 */
export function generatePassword(options: PasswordOptions, random: RandomSource = cryptoRandom): string {
  const { length, sets, excludeAmbiguous = false } = options
  if (!Number.isInteger(length) || length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(`Die Länge muss zwischen ${PASSWORD_MIN_LENGTH} und ${PASSWORD_MAX_LENGTH} liegen.`)
  }
  const uniqueSets = [...new Set(sets)]
  if (uniqueSets.length === 0) {
    throw new Error('Bitte mindestens eine Zeichenart auswählen.')
  }
  const charsets = uniqueSets.map(name => charsetFor(name, excludeAmbiguous))
  const pool = charsets.join('')
  const chars = charsets.map(set => set[randomInt(set.length, random)]!)
  while (chars.length < length) {
    chars.push(pool[randomInt(pool.length, random)]!)
  }
  return secureShuffle(chars, random).join('')
}

export function passwordEntropy(options: PasswordOptions): number {
  const pool = [...new Set(options.sets)]
    .map(name => charsetFor(name, options.excludeAmbiguous ?? false))
    .join('').length
  return pool === 0 ? 0 : options.length * Math.log2(pool)
}

export const PASSPHRASE_MIN_WORDS = 3
export const PASSPHRASE_MAX_WORDS = 20

export interface PassphraseOptions {
  words: number
  separator: string
  capitalize?: boolean
  appendNumber?: boolean
}

export function generatePassphrase(
  options: PassphraseOptions,
  wordlist: readonly string[],
  random: RandomSource = cryptoRandom
): string {
  const { words, separator, capitalize = false, appendNumber = false } = options
  if (!Number.isInteger(words) || words < PASSPHRASE_MIN_WORDS || words > PASSPHRASE_MAX_WORDS) {
    throw new RangeError(`Die Wortanzahl muss zwischen ${PASSPHRASE_MIN_WORDS} und ${PASSPHRASE_MAX_WORDS} liegen.`)
  }
  if (wordlist.length < 2) {
    throw new Error('Die Wortliste ist zu kurz.')
  }
  const picked = Array.from({ length: words }, () => {
    const word = wordlist[randomInt(wordlist.length, random)]!
    return capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word
  })
  if (appendNumber) {
    picked.push(String(randomInt(100, random)))
  }
  return picked.join(separator)
}

export function passphraseEntropy(options: PassphraseOptions, wordlistSize: number): number {
  const base = options.words * Math.log2(wordlistSize)
  return options.appendNumber ? base + Math.log2(100) : base
}

export type StrengthLevel = 'schwach' | 'mittel' | 'stark' | 'sehr stark'

/** Grobe Einordnung der Entropie in Bit. */
export function strengthLabel(bits: number): StrengthLevel {
  if (bits < 50) return 'schwach'
  if (bits < 70) return 'mittel'
  if (bits < 100) return 'stark'
  return 'sehr stark'
}
