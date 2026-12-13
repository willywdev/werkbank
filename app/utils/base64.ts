/** Maximum file size for Base64 conversion; the output is ~33 % larger and shown in a text field. */
export const BASE64_MAX_FILE_BYTES = 10 * 1024 * 1024

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  const base64 = btoa(binary)
  return urlSafe ? base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : base64
}

/**
 * Decodes standard or URL-safe Base64. Whitespace and missing padding are
 * tolerated, a data URL prefix (data:…;base64,) is stripped.
 */
export function base64ToBytes(input: string): Uint8Array {
  let value = input.trim().replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '')
  const invalid = /[^A-Za-z0-9+/\-_=]/.exec(value)
  if (invalid) {
    throw new Error(`Invalid character “${invalid[0]}” at position ${invalid.index + 1}.`)
  }
  if (/=[^=]/.test(value)) {
    throw new Error('Padding (=) is only allowed at the end.')
  }
  value = value.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/')
  if (value.length % 4 === 1) {
    throw new Error('The input length is not valid Base64 (one character too many or too few).')
  }
  value += '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(value)
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

export function encodeText(text: string, urlSafe = false): string {
  return bytesToBase64(new TextEncoder().encode(text), urlSafe)
}

export function decodeText(input: string): string {
  const bytes = base64ToBytes(input)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('The decoded data is not valid UTF-8 text. Use the File tab to download it as a file.')
  }
}

export function toDataUrl(bytes: Uint8Array, mimeType: string): string {
  return `data:${mimeType || 'application/octet-stream'};base64,${bytesToBase64(bytes)}`
}

/** Extracts the MIME type from a data URL, if present. */
export function mimeTypeFromDataUrl(input: string): string | undefined {
  return /^data:([^;,]+)[^,]*;base64,/i.exec(input.trim())?.[1]
}
