function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error('The result is not a finite number.')
  return value
}

/** p % of base. */
export function percentOf(percent: number, base: number): number {
  return finite((base * percent) / 100)
}

/** part is how many percent of whole. */
export function percentShare(part: number, whole: number): number {
  if (whole === 0) throw new Error('The whole cannot be zero.')
  return finite((part / whole) * 100)
}

/** Relative change from one value to another, in percent. */
export function percentChange(from: number, to: number): number {
  if (from === 0) throw new Error('The change from zero cannot be expressed in percent.')
  return finite(((to - from) / Math.abs(from)) * 100)
}

/** base increased (positive) or decreased (negative) by p %. */
export function applyPercent(base: number, percent: number): number {
  return finite(base * (1 + percent / 100))
}

/** The original value before it was increased or decreased by p %. */
export function reversePercent(result: number, percent: number): number {
  if (percent === -100) throw new Error('A decrease by 100 % cannot be reversed.')
  return finite(result / (1 + percent / 100))
}

/**
 * Rounds half away from zero to the given decimals. Uses the decimal string
 * representation, so 1.005 rounds to 1.01 as a person would expect.
 */
export function roundTo(value: number, decimals = 2): number {
  const sign = value < 0 ? -1 : 1
  const abs = Math.abs(value)
  // Beyond 2^53 there are no fractional digits left to round.
  if (abs * 10 ** decimals > Number.MAX_SAFE_INTEGER) return value
  const text = String(abs)
  // Tiny values like 1e-7 are printed in exponent form; plain scaling is exact enough there.
  if (text.includes('e')) return sign * (Math.round(abs * 10 ** decimals) / 10 ** decimals) || 0
  const rounded = Number(`${Math.round(Number(`${text}e${decimals}`))}e-${decimals}`)
  return sign * rounded || 0
}

export interface VatBreakdown {
  net: number
  vat: number
  gross: number
}

function checkRate(rate: number) {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error('The VAT rate must be between 0 and 100 %.')
}

/** Net and gross are rounded to cents; the VAT is their difference, so the three always add up. */
export function vatFromNet(net: number, rate: number, decimals = 2): VatBreakdown {
  checkRate(rate)
  const roundedNet = roundTo(net, decimals)
  const gross = roundTo(roundedNet * (1 + rate / 100), decimals)
  return { net: roundedNet, vat: roundTo(gross - roundedNet, decimals), gross }
}

export function vatFromGross(gross: number, rate: number, decimals = 2): VatBreakdown {
  checkRate(rate)
  const roundedGross = roundTo(gross, decimals)
  const net = roundTo(roundedGross / (1 + rate / 100), decimals)
  return { net, vat: roundTo(roundedGross - net, decimals), gross: roundedGross }
}

export function formatAmount(value: number, decimals = 2): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}
