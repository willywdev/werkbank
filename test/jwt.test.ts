import { describe, expect, it } from 'vitest'
import { decodeJwt, timeClaims, tokenTimeStatus } from '../app/utils/jwt'

// Example token from RFC 7519 / jwt.io (HS256)
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

function b64url(value: unknown): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

describe('decodeJwt', () => {
  it('decodes header and payload', () => {
    const jwt = decodeJwt(TOKEN)
    expect(jwt.header).toEqual({ alg: 'HS256', typ: 'JWT' })
    expect(jwt.payload).toEqual({ sub: '1234567890', name: 'John Doe', iat: 1516239022 })
    expect(jwt.signature).toBe('SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c')
  })

  it('accepts a Bearer prefix and surrounding whitespace', () => {
    expect(decodeJwt(`  Bearer ${TOKEN}\n`).header.alg).toBe('HS256')
  })

  it('decodes unsigned tokens with an empty signature', () => {
    const token = `${b64url({ alg: 'none' })}.${b64url({ a: 1 })}.`
    expect(decodeJwt(token)).toEqual({ header: { alg: 'none' }, payload: { a: 1 }, signature: '' })
  })

  it('decodes UTF-8 claims', () => {
    const payload = btoa(String.fromCharCode(...new TextEncoder().encode('{"name":"Zoë"}')))
      .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
    expect(decodeJwt(`${b64url({ alg: 'HS256' })}.${payload}.x`).payload).toEqual({ name: 'Zoë' })
  })

  it('reports empty input and wrong part counts', () => {
    expect(() => decodeJwt('  ')).toThrow(/paste a JWT/)
    expect(() => decodeJwt('a.b')).toThrow(/has 2/)
    expect(() => decodeJwt('a.b.c.d.e')).toThrow(/JWE/)
  })

  it('reports which part is broken', () => {
    expect(() => decodeJwt(`${b64url({ alg: 'HS256' })}.!!!.x`)).toThrow(/payload contains characters/)
    expect(() => decodeJwt(`bm90IGpzb24.${b64url({})}.x`)).toThrow('The header is not valid JSON.')
    expect(() => decodeJwt(`${b64url([1])}.${b64url({})}.x`)).toThrow(/header must be a JSON object/)
    expect(() => decodeJwt(`${b64url({})}.__8.x`)).toThrow(/payload is not valid Base64URL-encoded UTF-8/)
  })
})

describe('time claims', () => {
  const payload = { iat: 1000, nbf: 2000, exp: 3000, other: 4 }

  it('converts seconds to dates in chronological order', () => {
    expect(timeClaims(payload).map(c => [c.name, c.date.getTime()])).toEqual([
      ['iat', 1_000_000], ['nbf', 2_000_000], ['exp', 3_000_000]
    ])
  })

  it('ignores non-numeric claims and non-object payloads', () => {
    expect(timeClaims({ exp: '3000' })).toEqual([])
    expect(timeClaims('text')).toEqual([])
    expect(timeClaims(null)).toEqual([])
  })

  it('determines the time status', () => {
    expect(tokenTimeStatus(payload, new Date(1_500_000))).toBe('not-yet-valid')
    expect(tokenTimeStatus(payload, new Date(2_500_000))).toBe('valid')
    expect(tokenTimeStatus(payload, new Date(3_000_000))).toBe('expired')
    expect(tokenTimeStatus({ iat: 1 })).toBe('no-expiry')
  })
})
