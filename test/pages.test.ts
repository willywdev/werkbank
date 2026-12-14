import { describe, expect, it } from 'vitest'
import { PageRangeError, parsePageGroups, parsePageRange, partFilename } from '../app/utils/pages'

describe('page ranges', () => {
  it('parses single pages, ranges and open ranges', () => {
    expect(parsePageRange('1-3, 5, 8-', 10)).toEqual([1, 2, 3, 5, 8, 9, 10])
    expect(parsePageRange('-2', 5)).toEqual([1, 2])
    expect(parsePageRange('3-1', 5)).toEqual([3, 2, 1])
  })

  it('keeps groups apart', () => {
    expect(parsePageGroups('1-2; 4', 4)).toEqual([[1, 2], [4]])
  })

  it('rejects pages outside the document and garbage', () => {
    expect(() => parsePageRange('0', 3)).toThrow(PageRangeError)
    expect(() => parsePageRange('4', 3)).toThrow(PageRangeError)
    expect(() => parsePageRange('a', 3)).toThrow(PageRangeError)
    expect(() => parsePageRange(' , ', 3)).toThrow(PageRangeError)
  })

  it('names parts', () => {
    expect(partFilename('report.PDF', [1, 2, 3])).toBe('report-pages-1-3.pdf')
    expect(partFilename('x.pdf', [4])).toBe('x-page-4.pdf')
  })
})
