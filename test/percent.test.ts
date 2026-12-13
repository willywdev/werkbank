import { describe, expect, it } from 'vitest'
import {
  applyPercent, formatAmount, percentChange, percentOf, percentShare, reversePercent, roundTo, vatFromGross, vatFromNet
} from '../app/utils/percent'

describe('percentages', () => {
  it('computes the basic questions', () => {
    expect(percentOf(15, 80)).toBe(12)
    expect(percentShare(30, 120)).toBe(25)
    expect(percentChange(80, 100)).toBe(25)
    expect(percentChange(100, 80)).toBe(-20)
    expect(percentChange(-50, -25)).toBe(50)
  })

  it('applies and reverses increases and decreases', () => {
    expect(applyPercent(200, 10)).toBeCloseTo(220)
    expect(applyPercent(200, -25)).toBe(150)
    expect(reversePercent(220, 10)).toBeCloseTo(200)
    expect(reversePercent(150, -25)).toBe(200)
  })

  it('rejects undefined questions', () => {
    expect(() => percentShare(1, 0)).toThrow(/zero/)
    expect(() => percentChange(0, 5)).toThrow(/zero/)
    expect(() => reversePercent(0, -100)).toThrow(/100/)
    expect(() => percentOf(1e308, 1e308)).toThrow(/finite/)
  })
})

describe('roundTo', () => {
  it('rounds half away from zero without binary surprises', () => {
    expect(roundTo(1.005)).toBe(1.01)
    expect(roundTo(2.675)).toBe(2.68)
    expect(roundTo(-1.005)).toBe(-1.01)
    expect(roundTo(1.004)).toBe(1)
    expect(roundTo(1e-7)).toBe(0)
    expect(roundTo(-0.001)).toBe(0)
    expect(roundTo(12.3456, 3)).toBe(12.346)
    expect(roundTo(1e21)).toBe(1e21)
    expect(roundTo(-2.5e-7)).toBe(0)
    expect(roundTo(1.6e-7, 7)).toBe(2e-7)
  })
})

describe('VAT', () => {
  it('adds VAT to a net amount', () => {
    expect(vatFromNet(100, 19)).toEqual({ net: 100, vat: 19, gross: 119 })
    expect(vatFromNet(9.99, 7)).toEqual({ net: 9.99, vat: 0.7, gross: 10.69 })
    expect(vatFromNet(50, 0)).toEqual({ net: 50, vat: 0, gross: 50 })
  })

  it('extracts VAT from a gross amount', () => {
    expect(vatFromGross(119, 19)).toEqual({ net: 100, vat: 19, gross: 119 })
    expect(vatFromGross(10, 19)).toEqual({ net: 8.4, vat: 1.6, gross: 10 })
    expect(vatFromGross(24.99, 20)).toEqual({ net: 20.83, vat: 4.16, gross: 24.99 })
  })

  it('always adds up exactly', () => {
    for (let cents = 1; cents < 3000; cents += 7) {
      const { net, vat, gross } = vatFromGross(cents / 100, 19)
      expect(roundTo(net + vat)).toBe(gross)
    }
  })

  it('validates the rate', () => {
    expect(() => vatFromNet(1, -1)).toThrow(/rate/)
    expect(() => vatFromGross(1, 101)).toThrow(/rate/)
  })

  it('formats amounts', () => {
    expect(formatAmount(1234.5)).toBe('1,234.50')
    expect(formatAmount(0.7)).toBe('0.70')
  })
})
