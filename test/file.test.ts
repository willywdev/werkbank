import { describe, expect, it } from 'vitest'
import { FileTooLargeError, formatBytes, readFileBytes } from '../app/utils/file'

describe('formatBytes', () => {
  it('formats bytes and binary multiples', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1023)).toBe('1023 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatBytes(3 * 1024 ** 4)).toBe('3072.0 GB')
  })

  it('rejects invalid sizes', () => {
    expect(() => formatBytes(-1)).toThrow(RangeError)
    expect(() => formatBytes(Number.NaN)).toThrow(RangeError)
  })
})

describe('readFileBytes', () => {
  it('reads a small file into memory', async () => {
    const bytes = await readFileBytes(new Blob(['abc']), 10)
    expect(Array.from(bytes)).toEqual([97, 98, 99])
  })

  it('accepts a file exactly at the limit', async () => {
    await expect(readFileBytes(new Blob(['abc']), 3)).resolves.toHaveLength(3)
  })

  it('rejects files above the limit', async () => {
    await expect(readFileBytes(new Blob(['abcd']), 3)).rejects.toThrow(FileTooLargeError)
    await expect(readFileBytes(new Blob(['abcd']), 3)).rejects.toThrow('The file is 4 B; the limit is 3 B.')
  })
})
