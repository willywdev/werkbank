/**
 * Integer conversion between number bases with BigInt, so values of any size
 * stay exact. Prefixes (0b, 0o, 0x), underscores and spaces are accepted.
 */

export class NumberParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NumberParseError'
  }
}

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
const PREFIXES: Record<string, number> = { '0b': 2, '0o': 8, '0x': 16 }

export function parseInteger(input: string, base: number): bigint {
  if (!Number.isInteger(base) || base < 2 || base > 36) throw new RangeError('The base must be between 2 and 36.')
  let text = input.trim().toLowerCase().replace(/[\s_]/g, '')
  let negative = false
  if (text.startsWith('-')) {
    negative = true
    text = text.slice(1)
  }
  const prefix = PREFIXES[text.slice(0, 2)]
  if (prefix === base) text = text.slice(2)
  if (!text) throw new NumberParseError('Enter a number.')
  let value = 0n
  const big = BigInt(base)
  for (const char of text) {
    const digit = DIGITS.indexOf(char)
    if (digit === -1 || digit >= base) throw new NumberParseError(`“${char}” is not a digit in base ${base}.`)
    value = value * big + BigInt(digit)
  }
  return negative ? -value : value
}

export function formatInteger(value: bigint, base: number): string {
  return value.toString(base)
}

/** Groups digits from the right, e.g. 1111 0000 for binary. */
export function groupDigits(digits: string, size: number, separator = ' '): string {
  const negative = digits.startsWith('-')
  const body = negative ? digits.slice(1) : digits
  const groups: string[] = []
  for (let end = body.length; end > 0; end -= size) groups.unshift(body.slice(Math.max(0, end - size), end))
  return (negative ? '-' : '') + groups.join(separator)
}

export type BitWidth = 8 | 16 | 32 | 64

/** Two's complement bit pattern of a value in the given width; undefined if it does not fit. */
export function twosComplement(value: bigint, width: BitWidth): string | undefined {
  const min = -(1n << BigInt(width - 1))
  const max = (1n << BigInt(width)) - 1n
  if (value < min || value > max) return undefined
  return BigInt.asUintN(width, value).toString(2).padStart(width, '0')
}

/** Signed interpretation of a bit pattern of the given width. */
export function signedValue(value: bigint, width: BitWidth): bigint {
  return BigInt.asIntN(width, value)
}

export type BitOperation = 'and' | 'or' | 'xor' | 'shl' | 'shr'

export function bitOperation(a: bigint, b: bigint, operation: BitOperation): bigint {
  switch (operation) {
    case 'and': return a & b
    case 'or': return a | b
    case 'xor': return a ^ b
    case 'shl':
    case 'shr':
      if (b < 0n || b > 4096n) throw new RangeError('The shift has to be between 0 and 4096.')
      return operation === 'shl' ? a << b : a >> b
  }
}
