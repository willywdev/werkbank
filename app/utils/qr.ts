import { encode } from 'uqr'
import { contrastRatio, parseColor, toHex } from './color'

export type ErrorCorrection = 'L' | 'M' | 'Q' | 'H'

export interface QrMatrix {
  version: number
  /** Modules per side, without the quiet zone. */
  size: number
  /** `true` is a dark module. */
  modules: boolean[][]
}

/** Maximum payload in bytes per error correction level at version 40 (byte mode). */
export const QR_BYTE_CAPACITY: Record<ErrorCorrection, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 }

export function createQr(text: string, ecc: ErrorCorrection = 'M'): QrMatrix {
  if (text === '') throw new Error('Enter some text or a URL.')
  // Lone surrogates cannot be encoded as UTF-8; replace them instead of failing.
  const wellFormed = text.toWellFormed()
  const bytes = new TextEncoder().encode(wellFormed).length
  if (bytes > QR_BYTE_CAPACITY[ecc]) {
    throw new Error(`Too long for a QR code with error correction ${ecc}: ${bytes} bytes, at most about ${QR_BYTE_CAPACITY[ecc]}.`)
  }
  try {
    const result = encode(wellFormed, { ecc, border: 0 })
    return { version: result.version, size: result.size, modules: result.data }
  } catch {
    throw new Error(`Too long for a QR code with error correction ${ecc}.`)
  }
}

export interface QrStyle {
  foreground: string
  background: string
  /** Quiet zone in modules; the standard asks for 4. */
  margin: number
}

export interface CheckedStyle {
  foreground: string
  background: string
  margin: number
  warnings: string[]
}

/**
 * Normalises colours to hex (so nothing but a colour can end up in the SVG)
 * and warns about combinations that scanners struggle with.
 */
export function checkStyle(style: QrStyle): CheckedStyle {
  const fg = parseColor(style.foreground)
  const bg = parseColor(style.background)
  const margin = Math.max(0, Math.min(16, Math.round(style.margin)))
  const warnings: string[] = []
  const opaqueBg = { ...bg, a: 1 }
  const ratio = contrastRatio({ ...fg, a: 1 }, opaqueBg)
  if (ratio < 4) warnings.push(`Low contrast (${ratio.toFixed(1)} : 1). Many scanners need a strong contrast between the colours.`)
  const luminance = (c: { r: number, g: number, b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  if (luminance(fg) > luminance(bg)) warnings.push('Light modules on a dark background (inverted) are not supported by every scanner.')
  if (margin < 4) warnings.push('A quiet zone of less than 4 modules can make the code harder to scan.')
  if (fg.a < 1 || bg.a < 1) warnings.push('Transparent colours depend on what is behind the code.')
  return { foreground: toHex(fg), background: toHex(bg), margin, warnings }
}

/** One path with a horizontal run per row segment keeps the SVG small and crisp. */
export function qrToSvg(qr: QrMatrix, style: CheckedStyle): string {
  const total = qr.size + style.margin * 2
  let path = ''
  qr.modules.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (!row[x]) {
        x++
        continue
      }
      const start = x
      while (x < row.length && row[x]) x++
      path += `M${start + style.margin} ${y + style.margin}h${x - start}v1h-${x - start}z`
    }
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">`
    + `<rect width="${total}" height="${total}" fill="${style.background}"/>`
    + `<path d="${path}" fill="${style.foreground}"/></svg>`
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** The subset of CanvasRenderingContext2D needed to draw a code. */
export interface CanvasLike {
  fillStyle: string | CanvasGradient | CanvasPattern
  fillRect: (x: number, y: number, width: number, height: number) => void
}

/** Pixels per side for a PNG with whole-pixel modules. */
export function pngSize(qr: QrMatrix, margin: number, scale: number): number {
  return (qr.size + margin * 2) * scale
}

export function drawQr(ctx: CanvasLike, qr: QrMatrix, style: CheckedStyle, scale: number): void {
  const side = pngSize(qr, style.margin, scale)
  ctx.fillStyle = style.background
  ctx.fillRect(0, 0, side, side)
  ctx.fillStyle = style.foreground
  qr.modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) ctx.fillRect((x + style.margin) * scale, (y + style.margin) * scale, scale, scale)
    })
  })
}

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass'

export interface WifiNetwork {
  ssid: string
  password: string
  security: WifiSecurity
  hidden: boolean
}

/** Backslash-escapes the characters with a meaning in the WIFI: format. */
function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1')
}

/** Payload understood by the camera apps of Android and iOS to join a network. */
export function wifiPayload(network: WifiNetwork): string {
  if (network.ssid === '') throw new Error('Enter the network name (SSID).')
  if (network.security !== 'nopass' && network.password === '') throw new Error('Enter the password or choose “No password”.')
  const parts = [`T:${network.security}`, `S:${escapeWifi(network.ssid)}`]
  if (network.security !== 'nopass') parts.push(`P:${escapeWifi(network.password)}`)
  if (network.hidden) parts.push('H:true')
  return `WIFI:${parts.join(';')};;`
}
