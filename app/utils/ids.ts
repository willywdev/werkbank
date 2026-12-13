/** Returns n cryptographically secure random bytes. */
export function randomBytes(n: number): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(n))
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

function formatUuid(bytes: Uint8Array): string {
  const hex = toHex(bytes)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function assertLength(bytes: Uint8Array, length: number) {
  if (bytes.length !== length) {
    throw new RangeError(`Exactly ${length} random bytes are required.`)
  }
}

const MAX_TIMESTAMP = 2 ** 48 - 1

function assertTimestamp(ms: number) {
  if (!Number.isInteger(ms) || ms < 0 || ms > MAX_TIMESTAMP) {
    throw new RangeError('The timestamp must be an integer between 0 and 2^48 − 1.')
  }
}

/** UUID version 4 (RFC 9562): 122 random bits. */
export function uuidV4(random: Uint8Array = randomBytes(16)): string {
  assertLength(random, 16)
  const bytes = Uint8Array.from(random)
  bytes[6] = (bytes[6]! & 0x0F) | 0x40
  bytes[8] = (bytes[8]! & 0x3F) | 0x80
  return formatUuid(bytes)
}

/** UUID version 7 (RFC 9562): 48-bit Unix milliseconds followed by randomness. Sortable by time. */
export function uuidV7(timestamp: number = Date.now(), random: Uint8Array = randomBytes(10)): string {
  assertTimestamp(timestamp)
  assertLength(random, 10)
  const bytes = new Uint8Array(16)
  let t = timestamp
  for (let i = 5; i >= 0; i--) {
    bytes[i] = t % 256
    t = Math.floor(t / 256)
  }
  bytes.set(random, 6)
  bytes[6] = (random[0]! & 0x0F) | 0x70
  bytes[8] = (random[2]! & 0x3F) | 0x80
  return formatUuid(bytes)
}

/** Crockford Base32 without I, L, O, U. */
export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** ULID: 10 characters of timestamp (48 bits) + 16 characters of randomness (80 bits). */
export function ulid(timestamp: number = Date.now(), random: Uint8Array = randomBytes(10)): string {
  assertTimestamp(timestamp)
  assertLength(random, 10)
  let time = ''
  let t = timestamp
  for (let i = 0; i < 10; i++) {
    time = CROCKFORD[t % 32]! + time
    t = Math.floor(t / 32)
  }
  // 80 random bits as 16 characters of 5 bits each
  let bits = ''
  for (const byte of random) {
    bits += byte.toString(2).padStart(8, '0')
  }
  let rand = ''
  for (let i = 0; i < 80; i += 5) {
    rand += CROCKFORD[Number.parseInt(bits.slice(i, i + 5), 2)]!
  }
  return time + rand
}

export type IdKind = 'uuid4' | 'uuid7' | 'ulid'

export interface IdFormat {
  uppercase?: boolean
  hyphens?: boolean
}

export function generateIds(kind: IdKind, count: number, format: IdFormat = {}): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 1000) {
    throw new RangeError('The count must be between 1 and 1000.')
  }
  return Array.from({ length: count }, () => {
    let id = kind === 'ulid' ? ulid() : kind === 'uuid7' ? uuidV7() : uuidV4()
    if (kind !== 'ulid') {
      if (format.hyphens === false) id = id.replace(/-/g, '')
      if (format.uppercase) id = id.toUpperCase()
    }
    return id
  })
}

export type IdInfo
  = | { kind: 'uuid', version: number, variant: string, timestamp?: Date, normalized: string }
    | { kind: 'ulid', timestamp: Date, normalized: string }

const UUID_RE = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i
const ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i

function uuidVariant(nibble: number): string {
  if (nibble < 0x8) return 'NCS (legacy)'
  if (nibble < 0xC) return 'RFC 9562'
  if (nibble < 0xE) return 'Microsoft (legacy)'
  return 'reserved'
}

/** Detects a UUID or ULID and extracts its version or timestamp. */
export function inspectId(input: string): IdInfo {
  const value = input.trim()
  if (!value) {
    throw new Error('Please enter a UUID or ULID.')
  }
  if (UUID_RE.test(value)) {
    const hex = value.replace(/-/g, '').toLowerCase()
    const version = Number.parseInt(hex[12]!, 16)
    const variant = uuidVariant(Number.parseInt(hex[16]!, 16))
    const normalized = formatUuid(Uint8Array.from(hex.match(/../g)!, h => Number.parseInt(h, 16)))
    const info: IdInfo = { kind: 'uuid', version, variant, normalized }
    if (version === 7) {
      info.timestamp = new Date(Number.parseInt(hex.slice(0, 12), 16))
    }
    return info
  }
  if (ULID_RE.test(value)) {
    const normalized = value.toUpperCase()
    let ms = 0
    for (const char of normalized.slice(0, 10)) {
      ms = ms * 32 + CROCKFORD.indexOf(char)
    }
    return { kind: 'ulid', timestamp: new Date(ms), normalized }
  }
  throw new Error('This is neither a valid UUID (32 hex digits) nor a ULID (26 Crockford Base32 characters).')
}
