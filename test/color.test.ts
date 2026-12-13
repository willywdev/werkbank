import { describe, expect, it } from 'vitest'
import {
  composite, contrastRatio, hslToRgb, parseColor, relativeLuminance, rgbToHsl,
  toHex, toHslString, toRgbString, wcagChecks
} from '../app/utils/color'

describe('parseColor', () => {
  it('parses hex in all lengths, with or without #', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 })
    expect(parseColor('0080FF')).toEqual({ r: 0, g: 128, b: 255, a: 1 })
    expect(parseColor('#0000')).toEqual({ r: 0, g: 0, b: 0, a: 0 })
    expect(parseColor('#ff000080')).toEqual({ r: 255, g: 0, b: 0, a: 0.502 })
  })

  it('parses modern and legacy rgb syntax', () => {
    expect(parseColor('rgb(10 20 30)')).toEqual({ r: 10, g: 20, b: 30, a: 1 })
    expect(parseColor('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 })
    expect(parseColor('rgb(100% 0% 50% / 25%)')).toEqual({ r: 255, g: 0, b: 128, a: 0.25 })
    expect(parseColor('rgb(300 -5 0)')).toEqual({ r: 255, g: 0, b: 0, a: 1 })
  })

  it('parses hsl syntax', () => {
    expect(parseColor('hsl(0 100% 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 })
    expect(parseColor('hsla(120deg, 100%, 25%, 0.5)')).toEqual({ r: 0, g: 128, b: 0, a: 0.5 })
    expect(parseColor('hsl(-120 100% 50%)')).toEqual({ r: 0, g: 0, b: 255, a: 1 })
  })

  it('explains invalid input', () => {
    expect(() => parseColor('')).toThrow(/enter a color/)
    expect(() => parseColor('#12345')).toThrow(/Unrecognized color/)
    expect(() => parseColor('red')).toThrow(/Unrecognized color/)
    expect(() => parseColor('rgb(1 2)')).toThrow(/three components/)
    expect(() => parseColor('rgb(a b c)')).toThrow(/Invalid channel/)
  })
})

describe('conversions', () => {
  it('converts between RGB and HSL', () => {
    expect(rgbToHsl({ r: 51, g: 102, b: 153, a: 1 })).toEqual({ h: 210, s: 50, l: 40, a: 1 })
    expect(hslToRgb({ h: 210, s: 50, l: 40, a: 1 })).toEqual({ r: 51, g: 102, b: 153, a: 1 })
    expect(rgbToHsl({ r: 128, g: 128, b: 128, a: 1 })).toEqual({ h: 0, s: 0, l: 50.2, a: 1 })
  })

  it('round-trips many colors through HSL within rounding error', () => {
    for (let i = 0; i < 4096; i += 37) {
      const color = { r: (i * 7) % 256, g: (i * 13) % 256, b: (i * 29) % 256, a: 1 }
      const back = parseColor(toHslString(color))
      expect(Math.abs(back.r - color.r)).toBeLessThanOrEqual(2)
      expect(Math.abs(back.g - color.g)).toBeLessThanOrEqual(2)
      expect(Math.abs(back.b - color.b)).toBeLessThanOrEqual(2)
    }
  })

  it('formats colors', () => {
    const color = { r: 51, g: 102, b: 153, a: 1 }
    expect(toHex(color)).toBe('#336699')
    expect(toRgbString(color)).toBe('rgb(51 102 153)')
    expect(toHslString(color)).toBe('hsl(210 50% 40%)')
    const translucent = { ...color, a: 0.5 }
    expect(toHex(translucent)).toBe('#33669980')
    expect(toRgbString(translucent)).toBe('rgb(51 102 153 / 0.5)')
    expect(toHslString(translucent)).toBe('hsl(210 50% 40% / 0.5)')
  })
})

describe('contrast', () => {
  const black = parseColor('#000')
  const white = parseColor('#fff')

  it('computes relative luminance', () => {
    expect(relativeLuminance(black)).toBe(0)
    expect(relativeLuminance(white)).toBeCloseTo(1)
  })

  it('computes known contrast ratios', () => {
    expect(contrastRatio(black, white)).toBeCloseTo(21)
    expect(contrastRatio(white, white)).toBeCloseTo(1)
    expect(contrastRatio(parseColor('#777'), white)).toBeCloseTo(4.48, 2)
    expect(contrastRatio(parseColor('#767676'), white)).toBeCloseTo(4.54, 2)
  })

  it('is symmetric', () => {
    const a = parseColor('#336699')
    const b = parseColor('#ffcc00')
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a))
  })

  it('composites translucent colors', () => {
    expect(composite({ r: 0, g: 0, b: 0, a: 0.5 }, white)).toEqual({ r: 128, g: 128, b: 128, a: 1 })
    expect(contrastRatio({ r: 0, g: 0, b: 0, a: 0 }, white)).toBeCloseTo(1)
  })

  it('rates against WCAG thresholds without rounding up', () => {
    const rating = (ratio: number) => Object.fromEntries(wcagChecks(ratio).map(c => [c.label, c.pass]))
    expect(rating(4.499)).toMatchObject({ 'AA normal text': false, 'AA large text': true })
    expect(rating(4.5)).toMatchObject({ 'AA normal text': true, 'AAA normal text': false, 'AAA large text': true })
    expect(rating(7)).toMatchObject({ 'AAA normal text': true })
    expect(rating(2.9)).toMatchObject({ 'UI components & graphics': false })
  })
})
