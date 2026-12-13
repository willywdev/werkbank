const UNITS = ['B', 'KB', 'MB', 'GB'] as const

/** Human-readable size with binary multiples (1 KB = 1024 B). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    throw new RangeError('The size must be a non-negative number.')
  }
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${UNITS[unit]}`
}

export class FileTooLargeError extends Error {
  constructor(size: number, maxBytes: number) {
    super(`The file is ${formatBytes(size)}; the limit is ${formatBytes(maxBytes)}.`)
    this.name = 'FileTooLargeError'
  }
}

/**
 * Reads a file completely into memory after checking its size.
 * Nothing is uploaded or persisted; the bytes only live in this tab.
 */
export async function readFileBytes(file: Blob, maxBytes: number): Promise<Uint8Array> {
  if (file.size > maxBytes) {
    throw new FileTooLargeError(file.size, maxBytes)
  }
  return new Uint8Array(await file.arrayBuffer())
}
