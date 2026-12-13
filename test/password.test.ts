import { describe, expect, it } from 'vitest'
import {
  AMBIGUOUS, CHARSETS, generatePassphrase, generatePassword, passphraseEntropy,
  passwordEntropy, strengthLabel
} from '../app/utils/password'
import { GERMAN_WORDS } from '../app/utils/wordlist-de'

describe('generatePassword', () => {
  it('hat die gewünschte Länge', () => {
    expect(generatePassword({ length: 32, sets: ['lower', 'upper', 'digits', 'symbols'] })).toHaveLength(32)
  })

  it('enthält aus jeder gewählten Klasse mindestens ein Zeichen', () => {
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword({ length: 4, sets: ['lower', 'upper', 'digits', 'symbols'] })
      expect([...pw].some(c => CHARSETS.lower.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.upper.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.digits.includes(c))).toBe(true)
      expect([...pw].some(c => CHARSETS.symbols.includes(c))).toBe(true)
    }
  })

  it('nutzt nur gewählte Klassen', () => {
    expect(generatePassword({ length: 64, sets: ['digits'] })).toMatch(/^\d{64}$/)
  })

  it('lässt verwechselbare Zeichen weg', () => {
    for (let i = 0; i < 50; i++) {
      const pw = generatePassword({ length: 128, sets: ['lower', 'upper', 'digits', 'symbols'], excludeAmbiguous: true })
      expect([...pw].some(c => AMBIGUOUS.includes(c))).toBe(false)
    }
  })

  it('wirft ohne Zeichenklasse', () => {
    expect(() => generatePassword({ length: 12, sets: [] })).toThrow(/Zeichenart/)
  })

  it('wirft bei ungültiger Länge', () => {
    expect(() => generatePassword({ length: 3, sets: ['lower'] })).toThrow(RangeError)
    expect(() => generatePassword({ length: 257, sets: ['lower'] })).toThrow(RangeError)
    expect(() => generatePassword({ length: 10.5, sets: ['lower'] })).toThrow(RangeError)
  })

  it('erzeugt unterschiedliche Passwörter', () => {
    const set = new Set(Array.from({ length: 50 }, () => generatePassword({ length: 16, sets: ['lower'] })))
    expect(set.size).toBe(50)
  })
})

describe('passwordEntropy', () => {
  it('berechnet Länge mal log2(Poolgröße)', () => {
    expect(passwordEntropy({ length: 10, sets: ['digits'] })).toBeCloseTo(10 * Math.log2(10))
    expect(passwordEntropy({ length: 8, sets: ['lower', 'upper'] })).toBeCloseTo(8 * Math.log2(52))
  })

  it('liefert 0 ohne Zeichenklasse', () => {
    expect(passwordEntropy({ length: 8, sets: [] })).toBe(0)
  })
})

describe('generatePassphrase', () => {
  it('besteht aus Wörtern der Liste', () => {
    const phrase = generatePassphrase({ words: 6, separator: '-' }, GERMAN_WORDS)
    const parts = phrase.split('-')
    expect(parts).toHaveLength(6)
    for (const part of parts) {
      expect(GERMAN_WORDS).toContain(part)
    }
  })

  it('schreibt groß und hängt eine Zahl an', () => {
    const phrase = generatePassphrase({ words: 4, separator: ' ', capitalize: true, appendNumber: true }, ['alpha', 'beta'])
    const parts = phrase.split(' ')
    expect(parts).toHaveLength(5)
    expect(parts.slice(0, 4).every(p => /^[AB][a-z]+$/.test(p))).toBe(true)
    expect(parts[4]).toMatch(/^\d{1,2}$/)
  })

  it('wirft bei ungültiger Wortanzahl oder Liste', () => {
    expect(() => generatePassphrase({ words: 2, separator: '-' }, GERMAN_WORDS)).toThrow(RangeError)
    expect(() => generatePassphrase({ words: 21, separator: '-' }, GERMAN_WORDS)).toThrow(RangeError)
    expect(() => generatePassphrase({ words: 4, separator: '-' }, ['eins'])).toThrow(/Wortliste/)
  })
})

describe('Wortliste', () => {
  it('enthält nur eindeutige Wörter aus a–z', () => {
    expect(new Set(GERMAN_WORDS).size).toBe(GERMAN_WORDS.length)
    expect(GERMAN_WORDS.every(w => /^[a-z]{3,10}$/.test(w))).toBe(true)
    expect(GERMAN_WORDS.length).toBeGreaterThan(700)
  })
})

describe('Entropie und Stärke', () => {
  it('berechnet Passphrasen-Entropie', () => {
    expect(passphraseEntropy({ words: 5, separator: '-' }, 1024)).toBe(50)
    expect(passphraseEntropy({ words: 5, separator: '-', appendNumber: true }, 1024)).toBeCloseTo(50 + Math.log2(100))
  })

  it('ordnet Stärke ein', () => {
    expect(strengthLabel(30)).toBe('schwach')
    expect(strengthLabel(60)).toBe('mittel')
    expect(strengthLabel(80)).toBe('stark')
    expect(strengthLabel(128)).toBe('sehr stark')
  })
})
