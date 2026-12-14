import { describe, expect, it } from 'vitest'
import { chunkText } from '../app/utils/chunk'

describe('chunkText', () => {
  it('keeps short text in one chunk', () => {
    expect(chunkText('Hello world.', { size: 100, overlap: 0 })).toEqual([{ index: 0, text: 'Hello world.', length: 12 }])
  })

  it('never exceeds the chunk size', () => {
    const text = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(40)
    const chunks = chunkText(text, { size: 120, overlap: 30 })
    expect(chunks.length).toBeGreaterThan(10)
    expect(chunks.every(c => c.length <= 120)).toBe(true)
  })

  it('prefers paragraph boundaries', () => {
    const chunks = chunkText('First paragraph here.\n\nSecond paragraph here.', { size: 30, overlap: 0 })
    expect(chunks.map(c => c.text)).toEqual(['First paragraph here.', 'Second paragraph here.'])
  })

  it('repeats the end of the previous chunk as overlap', () => {
    const chunks = chunkText('one two three four five six seven eight', { size: 15, overlap: 6 })
    for (let i = 1; i < chunks.length; i++) {
      const lastWord = chunks[i - 1]!.text.split(' ').pop()!
      expect(chunks[i]!.text.startsWith(lastWord)).toBe(true)
    }
  })

  it('cuts words that are longer than the chunk size', () => {
    expect(chunkText('abcdefghij', { size: 4, overlap: 0 }).map(c => c.text)).toEqual(['abcd', 'efgh', 'ij'])
  })

  it('uses a custom length function', () => {
    const words = (t: string) => t.split(/\s+/).filter(Boolean).length
    const chunks = chunkText('a b c d e f g', { size: 3, overlap: 0, length: words })
    expect(chunks.map(c => c.text)).toEqual(['a b c', 'd e f', 'g'])
  })

  it('rejects invalid sizes', () => {
    expect(() => chunkText('x', { size: 0, overlap: 0 })).toThrow(RangeError)
    expect(() => chunkText('x', { size: 10, overlap: 10 })).toThrow(RangeError)
  })
})
