import { describe, expect, it } from 'vitest'
import { UNIT_CATEGORIES, convert, convertAll, formatNumber, parseNumber } from '../app/utils/units'

const c = (value: number, category: string, from: string, to: string) => formatNumber(convert(value, category, from, to))

describe('convert', () => {
  it('converts lengths and weights with exact definitions', () => {
    expect(c(1, 'length', 'in', 'cm')).toBe('2.54')
    expect(c(1, 'length', 'mi', 'km')).toBe('1.609344')
    expect(c(1, 'length', 'nmi', 'm')).toBe('1852')
    expect(c(1, 'mass', 'lb', 'g')).toBe('453.59237')
    expect(c(16, 'mass', 'oz', 'lb')).toBe('1')
    expect(c(1, 'mass', 'st', 'lb')).toBe('14')
  })

  it('converts temperatures with offsets', () => {
    expect(c(100, 'temperature', 'c', 'f')).toBe('212')
    expect(c(-40, 'temperature', 'f', 'c')).toBe('-40')
    expect(c(0, 'temperature', 'c', 'k')).toBe('273.15')
    expect(c(0, 'temperature', 'k', 'r')).toBe('0')
    expect(c(491.67, 'temperature', 'r', 'c')).toBe('0')
    expect(() => convert(-300, 'temperature', 'c', 'k')).toThrow(/absolute zero/)
    expect(c(-273.15, 'temperature', 'c', 'k')).toBe('0')
  })

  it('distinguishes decimal and binary data sizes', () => {
    expect(c(1, 'data', 'GiB', 'MB')).toBe('1073.741824')
    expect(c(1, 'data', 'B', 'bit')).toBe('8')
    expect(c(1, 'data', 'TB', 'GiB')).toBe('931.322574615')
    expect(() => convert(-1, 'data', 'B', 'kB')).toThrow(/negative/)
  })

  it('converts area, volume, speed and time', () => {
    expect(c(1, 'area', 'ha', 'm2')).toBe('10000')
    expect(c(640, 'area', 'ac', 'mi2')).toBe('1')
    expect(c(1, 'volume', 'gal', 'l')).toBe('3.785411784')
    expect(c(128, 'volume', 'floz', 'gal')).toBe('1')
    expect(c(100, 'speed', 'kmh', 'mps')).toBe('27.7777777778')
    expect(c(1, 'speed', 'kn', 'kmh')).toBe('1.852')
    expect(c(1, 'time', 'wk', 'h')).toBe('168')
  })

  it('round-trips every unit through every other unit', () => {
    for (const category of UNIT_CATEGORIES) {
      for (const from of category.units) {
        for (const to of category.units) {
          const back = convert(convert(42, category.id, from.id, to.id), category.id, to.id, from.id)
          expect(back).toBeCloseTo(42, 9)
        }
      }
    }
  })

  it('lists all units of a category', () => {
    const all = convertAll(1, 'length', 'm')
    expect(all.map(r => r.unit.id)).toContain('ft')
    expect(formatNumber(all.find(r => r.unit.id === 'cm')!.value)).toBe('100')
  })

  it('rejects unknown categories and units', () => {
    expect(() => convert(1, 'volts', 'v', 'v')).toThrow(/category/)
    expect(() => convert(1, 'length', 'm', 'parsec')).toThrow(/unit/)
  })
})

describe('parseNumber and formatNumber', () => {
  it('parses common notations', () => {
    expect(parseNumber('12.5')).toBe(12.5)
    expect(parseNumber('1,234.5')).toBe(1234.5)
    expect(parseNumber('0,75')).toBe(0.75)
    expect(parseNumber('-1e3')).toBe(-1000)
    expect(parseNumber(' 1 000 ')).toBe(1000)
    expect(parseNumber('.5')).toBe(0.5)
    expect(() => parseNumber('12abc')).toThrow(/number/)
    expect(() => parseNumber('')).toThrow()
    expect(() => parseNumber('1e999')).toThrow(/large/)
  })

  it('formats without floating point noise', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3')
    expect(formatNumber(1e21)).toBe('1e+21')
    expect(formatNumber(1.5e-9)).toBe('1.5e-9')
    expect(formatNumber(123456789)).toBe('123456789')
    expect(formatNumber(-0)).toBe('0')
  })
})
