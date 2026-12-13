import { describe, expect, it } from 'vitest'
import { checkStyle, createQr, drawQr, pngSize, qrToSvg, svgDataUrl, wifiPayload, type CanvasLike } from '../app/utils/qr'

const plain = checkStyle({ foreground: '#000000', background: '#ffffff', margin: 4 })

function hasFinderPattern(modules: boolean[][], top: number, left: number): boolean {
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3))
      if (modules[top + y]![left + x] !== (ring !== 2)) return false
    }
  }
  return true
}

describe('createQr', () => {
  it('encodes short text as a version 1 code with three finder patterns', () => {
    const qr = createQr('HELLO', 'M')
    expect(qr.version).toBe(1)
    expect(qr.size).toBe(21)
    expect(qr.modules).toHaveLength(21)
    expect(hasFinderPattern(qr.modules, 0, 0)).toBe(true)
    expect(hasFinderPattern(qr.modules, 0, 14)).toBe(true)
    expect(hasFinderPattern(qr.modules, 14, 0)).toBe(true)
  })

  it('grows with the payload and the error correction level', () => {
    const url = 'https://example.org/some/rather/long/path?with=query&and=more'
    expect(createQr(url, 'H').version).toBeGreaterThan(createQr(url, 'L').version)
    expect(createQr('x'.repeat(2000), 'L').size).toBe(createQr('x'.repeat(2000), 'L').version * 4 + 17)
  })

  it('encodes Unicode, including broken surrogates', () => {
    expect(createQr('Grüße 😀').version).toBeGreaterThanOrEqual(1)
    expect(() => createQr('broken \uD800 surrogate')).not.toThrow()
  })

  it('rejects empty and oversized input', () => {
    expect(() => createQr('')).toThrow(/Enter/)
    expect(() => createQr('x'.repeat(1300), 'H')).toThrow(/Too long.*1273/)
    expect(() => createQr('€'.repeat(1000), 'M')).toThrow(/3000 bytes/)
  })
})

describe('checkStyle', () => {
  it('normalises colours and clamps the margin', () => {
    const style = checkStyle({ foreground: 'rgb(0 0 128)', background: '#fff', margin: 99 })
    expect(style).toMatchObject({ foreground: '#000080', background: '#ffffff', margin: 16, warnings: [] })
  })

  it('warns about hard-to-scan combinations', () => {
    expect(checkStyle({ foreground: '#777', background: '#888', margin: 4 }).warnings[0]).toMatch(/contrast/)
    expect(checkStyle({ foreground: '#fff', background: '#000', margin: 4 }).warnings.join()).toMatch(/inverted/)
    expect(checkStyle({ foreground: '#000', background: '#fff', margin: 1 }).warnings.join()).toMatch(/quiet zone/)
  })

  it('rejects anything that is not a colour', () => {
    expect(() => checkStyle({ foreground: '"/><script>', background: '#fff', margin: 4 })).toThrow()
  })
})

describe('rendering', () => {
  it('builds a compact SVG with one path', () => {
    const qr = createQr('HELLO')
    const svg = qrToSvg(qr, plain)
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 29 29"/)
    expect(svg.match(/<path/g)).toHaveLength(1)
    // The top-left finder pattern starts with a 7-module run at the quiet zone offset.
    expect(svg).toContain('M4 4h7v1h-7z')
    expect(svgDataUrl(svg)).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/)
  })

  it('draws every dark module on a canvas', () => {
    const qr = createQr('HELLO')
    const calls: [string, number, number, number, number][] = []
    const ctx: CanvasLike = {
      fillStyle: '',
      fillRect(x, y, w, h) {
        calls.push([String(this.fillStyle), x, y, w, h])
      }
    }
    drawQr(ctx, qr, plain, 10)
    const dark = qr.modules.flat().filter(Boolean).length
    expect(calls[0]).toEqual(['#ffffff', 0, 0, 290, 290])
    expect(calls).toHaveLength(dark + 1)
    expect(calls[1]).toEqual(['#000000', 40, 40, 10, 10])
    expect(pngSize(qr, 4, 10)).toBe(290)
  })
})

describe('wifiPayload', () => {
  it('builds the WIFI: format with escaping', () => {
    expect(wifiPayload({ ssid: 'Home', password: 'secret', security: 'WPA', hidden: false })).toBe('WIFI:T:WPA;S:Home;P:secret;;')
    expect(wifiPayload({ ssid: 'Café;"1"', password: 'a:b\\c,d', security: 'WPA', hidden: true }))
      .toBe('WIFI:T:WPA;S:Café\\;\\"1\\";P:a\\:b\\\\c\\,d;H:true;;')
    expect(wifiPayload({ ssid: 'Guest', password: 'ignored', security: 'nopass', hidden: false })).toBe('WIFI:T:nopass;S:Guest;;')
  })

  it('requires an SSID and a password for protected networks', () => {
    expect(() => wifiPayload({ ssid: '', password: 'x', security: 'WPA', hidden: false })).toThrow(/SSID/)
    expect(() => wifiPayload({ ssid: 'Home', password: '', security: 'WEP', hidden: false })).toThrow(/password/)
  })
})
