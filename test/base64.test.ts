import { describe, expect, it } from 'vitest'
import {
  base64ToBytes, bytesToBase64, decodeText, encodeText, mimeTypeFromDataUrl, toDataUrl
} from '../app/utils/base64'

describe('encodeText', () => {
  it('matches the RFC 4648 test vectors', () => {
    const vectors: [string, string][] = [
      ['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'],
      ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']
    ]
    for (const [plain, encoded] of vectors) {
      expect(encodeText(plain)).toBe(encoded)
    }
  })

  it('encodes Unicode as UTF-8', () => {
    expect(encodeText('Grüße €')).toBe('R3LDvMOfZSDigqw=')
  })

  it('produces URL-safe output without padding', () => {
    expect(bytesToBase64(new Uint8Array([0xFB, 0xFF]))).toBe('+/8=')
    expect(bytesToBase64(new Uint8Array([0xFB, 0xFF]), true)).toBe('-_8')
  })
})

describe('decodeText', () => {
  it('round-trips text', () => {
    const text = 'Hello 👋 world\nline two'
    expect(decodeText(encodeText(text))).toBe(text)
  })

  it('accepts URL-safe input, whitespace and missing padding', () => {
    expect(Array.from(base64ToBytes(' -_8 '))).toEqual([0xFB, 0xFF])
    expect(decodeText('Zm9v\nYmE')).toBe('fooba')
  })

  it('strips a data URL prefix', () => {
    expect(decodeText('data:text/plain;base64,Zm9v')).toBe('foo')
  })

  it('reports invalid characters with their position', () => {
    expect(() => base64ToBytes('Zm9v*')).toThrow('Invalid character “*” at position 5.')
  })

  it('reports misplaced padding and invalid length', () => {
    expect(() => base64ToBytes('Zg==Zg')).toThrow(/Padding/)
    expect(() => base64ToBytes('Zm9vY')).toThrow(/length/)
  })

  it('reports binary data that is not UTF-8', () => {
    expect(() => decodeText('//79')).toThrow(/not valid UTF-8/)
  })
})

describe('data URLs', () => {
  it('builds a data URL with a fallback MIME type', () => {
    expect(toDataUrl(new Uint8Array([102, 111, 111]), 'text/plain')).toBe('data:text/plain;base64,Zm9v')
    expect(toDataUrl(new Uint8Array(), '')).toBe('data:application/octet-stream;base64,')
  })

  it('extracts the MIME type', () => {
    expect(mimeTypeFromDataUrl('data:image/png;base64,AAAA')).toBe('image/png')
    expect(mimeTypeFromDataUrl('AAAA')).toBeUndefined()
  })
})
