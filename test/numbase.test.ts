import { describe, expect, it } from 'vitest'
import { bitOperation, formatInteger, groupDigits, NumberParseError, parseInteger, signedValue, twosComplement } from '../app/utils/numbase'

describe('parseInteger', () => {
  it('parses all bases with prefixes, separators and signs', () => {
    expect(parseInteger('0xFF', 16)).toBe(255n)
    expect(parseInteger('1111_0000', 2)).toBe(240n)
    expect(parseInteger('-0o17', 8)).toBe(-15n)
    expect(parseInteger('zz', 36)).toBe(1295n)
  })

  it('stays exact beyond 2^53', () => {
    expect(formatInteger(parseInteger('18446744073709551615', 10), 16)).toBe('ffffffffffffffff')
  })

  it('rejects invalid digits', () => {
    expect(() => parseInteger('102', 2)).toThrow(NumberParseError)
    expect(() => parseInteger('', 10)).toThrow(NumberParseError)
  })
})

describe('bits', () => {
  it('builds two\'s complement patterns', () => {
    expect(twosComplement(-1n, 8)).toBe('11111111')
    expect(twosComplement(5n, 8)).toBe('00000101')
    expect(twosComplement(256n, 8)).toBeUndefined()
    expect(signedValue(255n, 8)).toBe(-1n)
  })

  it('groups digits from the right', () => {
    expect(groupDigits('101010', 4)).toBe('10 1010')
    expect(groupDigits('-1234567', 3, ',')).toBe('-1,234,567')
  })

  it('applies bit operations', () => {
    expect(bitOperation(12n, 10n, 'and')).toBe(8n)
    expect(bitOperation(12n, 10n, 'or')).toBe(14n)
    expect(bitOperation(12n, 10n, 'xor')).toBe(6n)
    expect(bitOperation(1n, 4n, 'shl')).toBe(16n)
    expect(bitOperation(16n, 2n, 'shr')).toBe(4n)
    expect(() => bitOperation(1n, -1n, 'shl')).toThrow(RangeError)
  })
})
