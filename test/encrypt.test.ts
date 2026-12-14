import { describe, expect, it } from 'vitest'
import { DecryptError, decryptBytes, decryptText, encryptBytes, encryptText, isEncrypted } from '../app/utils/encrypt'

// Few iterations keep the tests fast; the format stores the count.
const FAST = 1000

describe('encryptBytes / decryptBytes', () => {
  it('round-trips data and the file name', async () => {
    const data = new Uint8Array([0, 1, 2, 250, 255])
    const out = await encryptBytes(data, 'pässwörd', 'Bericht 2026.pdf', FAST)
    expect(isEncrypted(out)).toBe(true)
    const back = await decryptBytes(out, 'pässwörd')
    expect(back.name).toBe('Bericht 2026.pdf')
    expect([...back.data]).toEqual([...data])
  })

  it('uses a fresh salt and IV every time', async () => {
    const a = await encryptBytes(new Uint8Array(8), 'pw', '', FAST)
    const b = await encryptBytes(new Uint8Array(8), 'pw', '', FAST)
    expect(a).not.toEqual(b)
  })

  it('rejects a wrong password', async () => {
    const out = await encryptBytes(new Uint8Array([1, 2, 3]), 'right', '', FAST)
    await expect(decryptBytes(out, 'wrong')).rejects.toBeInstanceOf(DecryptError)
  })

  it('detects a changed header or ciphertext', async () => {
    const out = await encryptBytes(new Uint8Array([1, 2, 3]), 'pw', '', FAST)
    const body = out.slice()
    body[body.length - 1]! ^= 1
    await expect(decryptBytes(body, 'pw')).rejects.toBeInstanceOf(DecryptError)
    const salt = out.slice()
    salt[10]! ^= 1
    await expect(decryptBytes(salt, 'pw')).rejects.toBeInstanceOf(DecryptError)
  })

  it('refuses other files and an empty password', async () => {
    await expect(decryptBytes(new Uint8Array(100), 'pw')).rejects.toThrow('not a file encrypted')
    await expect(encryptBytes(new Uint8Array(1), '')).rejects.toThrow('password')
  })
})

describe('encryptText / decryptText', () => {
  it('round-trips Unicode text through Base64, ignoring line breaks', async () => {
    const armored = await encryptText('Grüße 👋\nZeile 2', 'pw')
    const wrapped = armored.replace(/(.{20})/g, '$1\n')
    expect(await decryptText(wrapped, 'pw')).toBe('Grüße 👋\nZeile 2')
  })

  it('reports invalid Base64', async () => {
    await expect(decryptText('no base64 here!', 'pw')).rejects.toThrow('Base64')
  })
})
