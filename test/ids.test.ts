import { describe, expect, it } from 'vitest'
import { generateIds, inspectId, ulid, uuidV4, uuidV7 } from '../app/utils/ids'

const UUID4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('uuidV4', () => {
  it('sets version and variant', () => {
    for (let i = 0; i < 100; i++) {
      expect(uuidV4()).toMatch(UUID4)
    }
  })

  it('overrides version/variant even when the bits are set', () => {
    expect(uuidV4(new Uint8Array(16).fill(0xFF))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
    expect(uuidV4(new Uint8Array(16))).toBe('00000000-0000-4000-8000-000000000000')
  })

  it('throws on a wrong byte count', () => {
    expect(() => uuidV4(new Uint8Array(15))).toThrow(RangeError)
  })
})

describe('uuidV7', () => {
  it('matches the RFC 9562 test vector', () => {
    const random = Uint8Array.from([0x0C, 0xC3, 0x18, 0xC4, 0xDC, 0x0C, 0x0C, 0x07, 0x39, 0x8F])
    expect(uuidV7(0x017F22E279B0, random)).toBe('017f22e2-79b0-7cc3-98c4-dc0c0c07398f')
  })

  it('is sortable by time', () => {
    const a = uuidV7(1000)
    const b = uuidV7(2000)
    expect(a < b).toBe(true)
  })

  it('throws on an invalid timestamp', () => {
    expect(() => uuidV7(-1)).toThrow(RangeError)
    expect(() => uuidV7(2 ** 48)).toThrow(RangeError)
  })
})

describe('ulid', () => {
  it('encodes the timestamp as in the specification', () => {
    expect(ulid(1469918176385).slice(0, 10)).toBe('01ARYZ6S41')
  })

  it('encodes randomness with Crockford Base32', () => {
    expect(ulid(0, new Uint8Array(10))).toBe('00000000000000000000000000')
    expect(ulid(0, new Uint8Array(10).fill(0xFF))).toBe('0000000000ZZZZZZZZZZZZZZZZ')
  })

  it('has 26 valid characters', () => {
    expect(ulid()).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/)
  })

  it('throws on invalid input', () => {
    expect(() => ulid(1.5)).toThrow(RangeError)
    expect(() => ulid(0, new Uint8Array(9))).toThrow(RangeError)
  })
})

describe('generateIds', () => {
  it('generates the requested number of unique IDs', () => {
    const ids = generateIds('uuid4', 200)
    expect(new Set(ids).size).toBe(200)
  })

  it('formats without hyphens and in uppercase', () => {
    const [id] = generateIds('uuid7', 1, { uppercase: true, hyphens: false })
    expect(id).toMatch(/^[0-9A-F]{32}$/)
  })

  it('throws on an invalid count', () => {
    expect(() => generateIds('ulid', 0)).toThrow(RangeError)
    expect(() => generateIds('ulid', 1001)).toThrow(RangeError)
  })
})

describe('inspectId', () => {
  it('detects UUID v4', () => {
    const info = inspectId('  F47AC10B58CC4372A5670E02B2C3D479 ')
    expect(info).toMatchObject({ kind: 'uuid', version: 4, variant: 'RFC 9562', normalized: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' })
  })

  it('extracts the timestamp from UUID v7', () => {
    const info = inspectId('017f22e2-79b0-7cc3-98c4-dc0c0c07398f')
    expect(info.kind).toBe('uuid')
    expect(info.timestamp?.getTime()).toBe(0x017F22E279B0)
  })

  it('extracts the timestamp from a ULID, also in lowercase', () => {
    const info = inspectId('01aryz6s41tsv4rrffq69g5fav')
    expect(info).toMatchObject({ kind: 'ulid', normalized: '01ARYZ6S41TSV4RRFFQ69G5FAV' })
    expect(info.timestamp?.getTime()).toBe(1469918176385)
  })

  it('reports empty and invalid input', () => {
    expect(() => inspectId('  ')).toThrow(/enter/)
    expect(() => inspectId('not-a-uuid')).toThrow(/neither/)
    expect(() => inspectId('8ZZZZZZZZZZZZZZZZZZZZZZZZZ')).toThrow(/neither/)
    expect(() => inspectId('01ARYZ6S41TSV4RRFFQ69G5FAI')).toThrow(/neither/)
  })
})
