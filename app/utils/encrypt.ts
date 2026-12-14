/**
 * Password-based encryption with the Web Crypto API.
 *
 * Key: PBKDF2-SHA-256 with a random 16-byte salt. Cipher: AES-256-GCM with a
 * random 12-byte IV; the header is authenticated too, so any change to the
 * file or a wrong password makes decryption fail instead of returning garbage.
 *
 * Layout: "WBK1" | iterations (uint32 BE) | salt (16) | iv (12) | ciphertext.
 * The plaintext starts with the file name: length (uint16 BE) | UTF-8 name | data.
 */

import { base64ToBytes, bytesToBase64 } from './base64'

const MAGIC = [0x57, 0x42, 0x4b, 0x31] // "WBK1"
const SALT_BYTES = 16
const IV_BYTES = 12
const HEADER_BYTES = MAGIC.length + 4 + SALT_BYTES + IV_BYTES
/** OWASP recommendation for PBKDF2-HMAC-SHA256 (2023). */
export const PBKDF2_ITERATIONS = 600_000
/** Older or tampered files must not make the browser hang. */
const MAX_ITERATIONS = 10_000_000
export const ENCRYPTED_EXTENSION = '.wbk'

export class DecryptError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DecryptError'
  }
}

export interface Decrypted {
  name: string
  data: Uint8Array<ArrayBuffer>
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptBytes(data: Uint8Array, password: string, name = '', iterations = PBKDF2_ITERATIONS): Promise<Uint8Array<ArrayBuffer>> {
  if (!password) throw new Error('Enter a password.')
  const nameBytes = new TextEncoder().encode(name)
  if (nameBytes.length > 0xffff) throw new Error('The file name is too long.')
  const header = new Uint8Array(HEADER_BYTES)
  header.set(MAGIC, 0)
  new DataView(header.buffer).setUint32(MAGIC.length, iterations)
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  header.set(salt, MAGIC.length + 4)
  header.set(iv, MAGIC.length + 4 + SALT_BYTES)

  const plain = new Uint8Array(2 + nameBytes.length + data.length)
  new DataView(plain.buffer).setUint16(0, nameBytes.length)
  plain.set(nameBytes, 2)
  plain.set(data, 2 + nameBytes.length)

  const key = await deriveKey(password, salt, iterations)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, plain))
  const out = new Uint8Array(header.length + cipher.length)
  out.set(header, 0)
  out.set(cipher, header.length)
  return out
}

export function isEncrypted(data: Uint8Array): boolean {
  return data.length >= HEADER_BYTES && MAGIC.every((byte, i) => data[i] === byte)
}

export async function decryptBytes(data: Uint8Array, password: string): Promise<Decrypted> {
  if (!isEncrypted(data)) throw new DecryptError('This is not a file encrypted with this tool.')
  const iterations = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(MAGIC.length)
  if (iterations < 1 || iterations > MAX_ITERATIONS) throw new DecryptError('The file header is damaged.')
  const header = data.slice(0, HEADER_BYTES)
  const salt = data.slice(MAGIC.length + 4, MAGIC.length + 4 + SALT_BYTES)
  const iv = data.slice(MAGIC.length + 4 + SALT_BYTES, HEADER_BYTES)
  const key = await deriveKey(password, salt, iterations)
  let plain: Uint8Array<ArrayBuffer>
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: header }, key, data.slice(HEADER_BYTES)))
  } catch {
    throw new DecryptError('Wrong password, or the data was changed or is incomplete.')
  }
  const nameLength = new DataView(plain.buffer).getUint16(0)
  return {
    name: new TextDecoder().decode(plain.subarray(2, 2 + nameLength)),
    data: plain.slice(2 + nameLength)
  }
}

/** Text mode: the encrypted bytes as Base64, so they can be pasted anywhere. */
export async function encryptText(text: string, password: string): Promise<string> {
  return bytesToBase64(await encryptBytes(new TextEncoder().encode(text), password))
}

export async function decryptText(armored: string, password: string): Promise<string> {
  let bytes: Uint8Array
  try {
    bytes = base64ToBytes(armored)
  } catch {
    throw new DecryptError('This is not valid Base64.')
  }
  const { data } = await decryptBytes(bytes, password)
  return new TextDecoder('utf-8', { fatal: true }).decode(data)
}
