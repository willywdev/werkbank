import { describe, expect, it } from 'vitest'
import { bytesToBase64 } from '../app/utils/base64'
import { bytesToHex, digest, findMatchingHash, hashAll, hashText } from '../app/utils/hash'

// Test vectors from FIPS 180-4 / NIST examples
const ABC = {
  'SHA-1': 'a9993e364706816aba3e25717850c26c9cd0d89d',
  'SHA-256': 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  'SHA-384': 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
  'SHA-512': 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f'
}

describe('hashText', () => {
  it('matches the NIST "abc" vectors for all algorithms', async () => {
    const results = await hashText('abc')
    for (const r of results) {
      expect(r.hex).toBe(ABC[r.algorithm])
    }
  })

  it('hashes the empty string', async () => {
    const [sha1, sha256] = await hashText('')
    expect(sha1!.hex).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709')
    expect(sha256!.hex).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('encodes text as UTF-8', async () => {
    const results = await hashText('€')
    const bytes = await hashAll(new Uint8Array([0xE2, 0x82, 0xAC]))
    expect(results).toEqual(bytes)
  })
})

describe('digest', () => {
  it('rejects unsupported algorithms', async () => {
    // @ts-expect-error deliberately invalid algorithm
    await expect(digest('MD5', new Uint8Array())).rejects.toThrow(/Unsupported/)
  })
})

describe('encodings', () => {
  it('converts bytes to hex and Base64', () => {
    const bytes = new Uint8Array([0, 15, 255])
    expect(bytesToHex(bytes)).toBe('000fff')
    expect(bytesToBase64(bytes)).toBe('AA//')
  })

  it('handles large inputs in chunks', () => {
    const big = new Uint8Array(100_000).fill(65)
    expect(atob(bytesToBase64(big))).toHaveLength(100_000)
  })
})

describe('findMatchingHash', () => {
  it('finds a match by hex in any case and with whitespace', async () => {
    const results = await hashText('abc')
    expect(findMatchingHash(` ${ABC['SHA-256'].toUpperCase()}\n`, results)).toBe('SHA-256')
  })

  it('finds a match by Base64', async () => {
    const results = await hashText('abc')
    const sha1 = results.find(r => r.algorithm === 'SHA-1')!
    expect(findMatchingHash(sha1.base64, results)).toBe('SHA-1')
  })

  it('returns undefined for empty or non-matching input', async () => {
    const results = await hashText('abc')
    expect(findMatchingHash('   ', results)).toBeUndefined()
    expect(findMatchingHash('deadbeef', results)).toBeUndefined()
  })
})
