export interface Rgba {
  /** 0–255 */
  r: number
  g: number
  b: number
  /** 0–1 */
  a: number
}

export interface Hsla {
  /** 0–360 */
  h: number
  /** 0–100 */
  s: number
  l: number
  a: number
}

const FORMATS_HINT = 'Use #rgb, #rrggbb, #rrggbbaa, rgb(…) or hsl(…).'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function parseNumber(token: string, what: string): number {
  const value = Number(token)
  if (token === '' || !Number.isFinite(value)) throw new Error(`Invalid ${what}: “${token}”. ${FORMATS_HINT}`)
  return value
}

function parseAlpha(token: string | undefined): number {
  if (token === undefined) return 1
  const value = token.endsWith('%') ? parseNumber(token.slice(0, -1), 'alpha') / 100 : parseNumber(token, 'alpha')
  return clamp(value, 0, 1)
}

/** Splits “a b c / d” and “a, b, c, d” into components. */
function components(body: string): { values: string[], alpha?: string } {
  const [main = '', alpha] = body.split('/').map(part => part.trim())
  const values = main.includes(',') ? main.split(',').map(v => v.trim()) : main.split(/\s+/).filter(Boolean)
  if (alpha !== undefined) return { values, alpha }
  if (values.length === 4) return { values: values.slice(0, 3), alpha: values[3] }
  return { values }
}

export function parseColor(input: string): Rgba {
  const value = input.trim().toLowerCase()
  if (!value) throw new Error(`Please enter a color. ${FORMATS_HINT}`)

  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(value)
  if (hex) {
    let digits = hex[1]!
    if (digits.length <= 4) digits = [...digits].map(d => d + d).join('')
    const n = (i: number) => Number.parseInt(digits.slice(i, i + 2), 16)
    return { r: n(0), g: n(2), b: n(4), a: digits.length === 8 ? Math.round((n(6) / 255) * 1000) / 1000 : 1 }
  }

  const fn = /^(rgba?|hsla?)\((.*)\)$/.exec(value)
  if (!fn) throw new Error(`Unrecognized color “${input.trim()}”. ${FORMATS_HINT}`)
  const { values, alpha } = components(fn[2]!)
  if (values.length !== 3) throw new Error(`Expected three components in ${fn[1]}(…).`)

  if (fn[1]!.startsWith('rgb')) {
    const [r, g, b] = values.map(v => v.endsWith('%')
      ? clamp((parseNumber(v.slice(0, -1), 'channel') / 100) * 255, 0, 255)
      : clamp(parseNumber(v, 'channel'), 0, 255)) as [number, number, number]
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b), a: parseAlpha(alpha) }
  }

  const h = parseNumber(values[0]!.replace(/deg$/, ''), 'hue')
  const s = clamp(parseNumber(values[1]!.replace(/%$/, ''), 'saturation'), 0, 100)
  const l = clamp(parseNumber(values[2]!.replace(/%$/, ''), 'lightness'), 0, 100)
  return hslToRgb({ h, s, l, a: parseAlpha(alpha) })
}

export function hslToRgb({ h, s, l, a }: Hsla): Rgba {
  const hue = ((h % 360) + 360) % 360
  const sat = s / 100
  const light = l / 100
  const k = (n: number) => (n + hue / 30) % 12
  const f = (n: number) => light - sat * Math.min(light, 1 - light) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255), a }
}

export function rgbToHsl({ r, g, b, a }: Rgba): Hsla {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === rn) h = 60 * (((gn - bn) / d) % 6)
    else if (max === gn) h = 60 * ((bn - rn) / d + 2)
    else h = 60 * ((rn - gn) / d + 4)
  }
  return { h: Math.round((h + 360) % 360), s: Math.round(s * 1000) / 10, l: Math.round(l * 1000) / 10, a }
}

const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0')

export function toHex(color: Rgba): string {
  const base = `#${hex2(color.r)}${hex2(color.g)}${hex2(color.b)}`
  return color.a < 1 ? base + hex2(color.a * 255) : base
}

const formatAlpha = (a: number) => String(Math.round(a * 1000) / 1000)

export function toRgbString(color: Rgba): string {
  return color.a < 1
    ? `rgb(${color.r} ${color.g} ${color.b} / ${formatAlpha(color.a)})`
    : `rgb(${color.r} ${color.g} ${color.b})`
}

export function toHslString(color: Rgba): string {
  const { h, s, l } = rgbToHsl(color)
  return color.a < 1 ? `hsl(${h} ${s}% ${l}% / ${formatAlpha(color.a)})` : `hsl(${h} ${s}% ${l}%)`
}

/** Composites a (possibly translucent) color over an opaque background. */
export function composite(top: Rgba, bottom: Rgba): Rgba {
  const mix = (t: number, b: number) => Math.round(t * top.a + b * (1 - top.a))
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 }
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 }

/** Relative luminance as defined in WCAG 2.2. */
export function relativeLuminance({ r, g, b }: Rgba): number {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/**
 * Contrast ratio between text and background (1–21). A translucent background
 * is placed on white first, then the text is composited over it.
 */
export function contrastRatio(foreground: Rgba, background: Rgba): number {
  const bg = background.a < 1 ? composite(background, WHITE) : background
  const fg = foreground.a < 1 ? composite(foreground, bg) : foreground
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

export interface WcagCheck {
  label: string
  required: number
  pass: boolean
}

/** WCAG 2.2 success criteria 1.4.3, 1.4.6 and 1.4.11. */
export function wcagChecks(ratio: number): WcagCheck[] {
  const checks: [string, number][] = [
    ['AA normal text', 4.5],
    ['AA large text', 3],
    ['AAA normal text', 7],
    ['AAA large text', 4.5],
    ['UI components & graphics', 3]
  ]
  // Compare against the ratio rounded down to two decimals, so 4.499 never passes 4.5.
  const value = Math.floor(ratio * 100) / 100
  return checks.map(([label, required]) => ({ label, required, pass: value >= required }))
}
