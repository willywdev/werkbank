export const HASH_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const
export type HashAlgorithm = typeof HASH_ALGORITHMS[number]

/** Maximum file size for hashing; Web Crypto needs the whole file in memory. */
export const HASH_MAX_FILE_BYTES = 200 * 1024 * 1024

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

export async function digest(algorithm: HashAlgorithm, data: Uint8Array): Promise<Uint8Array> {
  if (!HASH_ALGORITHMS.includes(algorithm)) {
    throw new Error(`Unsupported algorithm: ${String(algorithm)}`)
  }
  return new Uint8Array(await globalThis.crypto.subtle.digest(algorithm, data as Uint8Array<ArrayBuffer>))
}

export interface HashResult {
  algorithm: HashAlgorithm
  hex: string
  base64: string
}

/** Computes all supported digests of the given bytes. */
export async function hashAll(data: Uint8Array): Promise<HashResult[]> {
  return Promise.all(HASH_ALGORITHMS.map(async (algorithm) => {
    const bytes = await digest(algorithm, data)
    return { algorithm, hex: bytesToHex(bytes), base64: bytesToBase64(bytes) }
  }))
}

export function hashText(text: string): Promise<HashResult[]> {
  return hashAll(new TextEncoder().encode(text))
}

/**
 * Compares an expected hash (hex in any case, or Base64) with the results.
 * Returns the matching algorithm or undefined.
 */
export function findMatchingHash(expected: string, results: readonly HashResult[]): HashAlgorithm | undefined {
  const value = expected.trim().replace(/\s+/g, '')
  if (!value) {
    return undefined
  }
  const lower = value.toLowerCase()
  return results.find(r => r.hex === lower || r.base64 === value)?.algorithm
}
