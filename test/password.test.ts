import { describe, expect, it } from 'vitest'
import {
  AMBIGUOUS, CHARSETS, generatePassphrase, generatePassword, passphraseEntropy,
  passwordEntropy, strengthLabel
} from '../app/utils/password'
import { EFF_WORDS } from '../app/utils/wordlist-eff'

describe('generatePassword', () => {
  it('has the requested length', () => {
    expect(generatePassword({ length: 32, sets: ['lower', 'upper', 'digits', 'symbols'] })).toHaveLength(32)
  })

  it('contains at least one character from each selected set', () => {
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword({ length: 4, sets: ['lower', 'upper', 'digits', 'symbols'] })
      expect([...pw].some(c => CHARSETS.lower.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.upper.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.digits.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.symbols.includes(c))).toBe(true)
    }
  })

  it('uses only the selected sets', () => {
    expect(generatePassword({ length: 64, sets: ['digits'] })).toMatch(/^\d{64}$/)
  })

  it('excludes ambiguous characters', () => {
    for (let i = 0; i < 50; i++) {
      const pw = generatePassword({ length: 128, sets: ['lower', 'upper', 'digits', 'symbols'], excludeAmbiguous: true })
      expect([...pw].some(c => AMBIGUOUS.includes(c))).toBe(false)
    }
  })

  it('throws without a character set', () => {
    expect(() => generatePassword({ length: 12, sets: [] })).toThrow(/character set/)
  })

  it('throws on an invalid length', () => {
    expect(() => generatePassword({ length: 3, sets: ['lower'] })).toThrow(RangeError)
    expect(() => generatePassword({ length: 257, sets: ['lower'] })).toThrow(RangeError)
    expect(() => generatePassword({ length: 10.5, sets: ['lower'] })).toThrow(RangeError)
  })

  it('generates different passwords', () => {
    const set = new Set(Array.from({ length: 50 }, () => generatePassword({ length: 16, sets: ['lower'] })))
    expect(set.size).toBe(50)
  })
})

describe('passwordEntropy', () => {
  it('computes length times log2(pool size)', () => {
    expect(passwordEntropy({ length: 10, sets: ['digits'] })).toBeCloseTo(10 * Math.log2(10))
    expect(passwordEntropy({ length: 8, sets: ['lower', 'upper'] })).toBeCloseTo(8 * Math.log2(52))
  })

  it('returns 0 without a character set', () => {
    expect(passwordEntropy({ length: 8, sets: [] })).toBe(0)
  })
})

describe('generatePassphrase', () => {
  it('consists of words from the list', () => {
    const phrase = generatePassphrase({ words: 6, separator: ' ' }, EFF_WORDS)
    const parts = phrase.split(' ')
    expect(parts).toHaveLength(6)
    for (const part of parts) {
      expect(EFF_WORDS).toContain(part)
    }
  })

  it('capitalizes and appends a number', () => {
    const phrase = generatePassphrase({ words: 4, separator: ' ', capitalize: true, appendNumber: true }, ['alpha', 'beta'])
    const parts = phrase.split(' ')
    expect(parts).toHaveLength(5)
    expect(parts.slice(0, 4).every(p => /^[AB][a-z]+$/.test(p))).toBe(true)
    expect(parts[4]).toMatch(/^\d{1,2}$/)
  })

  it('throws on an invalid word count or list', () => {
    expect(() => generatePassphrase({ words: 2, separator: '-' }, EFF_WORDS)).toThrow(RangeError)
    expect(() => generatePassphrase({ words: 21, separator: '-' }, EFF_WORDS)).toThrow(RangeError)
    expect(() => generatePassphrase({ words: 4, separator: '-' }, ['one'])).toThrow(/wordlist/)
  })
})

describe('wordlist', () => {
  it('contains the 7,776 unique EFF words', () => {
    expect(new Set(EFF_WORDS).size).toBe(EFF_WORDS.length)
    expect(EFF_WORDS).toHaveLength(7776)
    expect(EFF_WORDS.every(w => /^[a-z-]+$/.test(w))).toBe(true)
    expect(EFF_WORDS[0]).toBe('abacus')
    expect(EFF_WORDS.at(-1)).toBe('zoom')
  })
})

describe('entropy and strength', () => {
  it('computes passphrase entropy', () => {
    expect(passphraseEntropy({ words: 5, separator: '-' }, 1024)).toBe(50)
    expect(passphraseEntropy({ words: 5, separator: '-', appendNumber: true }, 1024)).toBeCloseTo(50 + Math.log2(100))
  })

  it('classifies strength', () => {
    expect(strengthLabel(30)).toBe('weak')
    expect(strengthLabel(60)).toBe('fair')
    expect(strengthLabel(80)).toBe('strong')
    expect(strengthLabel(128)).toBe('very strong')
  })
})
