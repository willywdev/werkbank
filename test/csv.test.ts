import { describe, expect, it } from 'vitest'
import { detectDelimiter, parseCsv, stringifyCsv } from '../app/utils/csv'

describe('parseCsv', () => {
  it('parses simple rows with any line ending', () => {
    expect(parseCsv('a,b\r\n1,2\n3,4\r5,6')).toEqual([['a', 'b'], ['1', '2'], ['3', '4'], ['5', '6']])
    expect(parseCsv('a,b\n')).toEqual([['a', 'b']])
    expect(parseCsv('')).toEqual([])
  })

  it('handles quotes, doubled quotes, delimiters and line breaks in fields', () => {
    expect(parseCsv('"a,b","say ""hi""","line\nbreak",plain')).toEqual([['a,b', 'say "hi"', 'line\nbreak', 'plain']])
    expect(parseCsv('x,"",y')).toEqual([['x', '', 'y']])
    expect(parseCsv('a,b,\n,,')).toEqual([['a', 'b', ''], ['', '', '']])
    expect(parseCsv('\uFEFFname;city\nAda;"London; UK"', ';')).toEqual([['name', 'city'], ['Ada', 'London; UK']])
  })

  it('keeps quotes inside unquoted fields', () => {
    expect(parseCsv('5" screen,x')).toEqual([['5" screen', 'x']])
  })

  it('reports broken quoting with the line number', () => {
    expect(() => parseCsv('a\nb\n"open, never closed')).toThrow(/Line 3: A quoted field is not closed/)
    expect(() => parseCsv('a,"b"c')).toThrow(/Line 1: Unexpected text after a closing quote/)
    expect(() => parseCsv('"multi\nline"x')).toThrow(/Line 2/)
  })
})

describe('detectDelimiter', () => {
  it('picks the most frequent delimiter outside quotes in the first line', () => {
    expect(detectDelimiter('a;b;c\n1,5;2;3')).toBe(';')
    expect(detectDelimiter('a\tb\n')).toBe('\t')
    expect(detectDelimiter('"x;y;z",b,c')).toBe(',')
    expect(detectDelimiter('single')).toBe(',')
  })
})

describe('stringifyCsv', () => {
  it('quotes only where needed and round-trips', () => {
    const rows = [['name', 'note'], ['Ada', 'says "hi", twice'], ['Bob', 'line\nbreak'], ['', ' padded ']]
    const csv = stringifyCsv(rows)
    expect(csv).toBe('name,note\r\nAda,"says ""hi"", twice"\r\nBob,"line\nbreak"\r\n," padded "')
    expect(parseCsv(csv)).toEqual(rows)
  })

  it('uses other delimiters and can neutralise spreadsheet formulas', () => {
    expect(stringifyCsv([['a;b', 'c']], { delimiter: ';' })).toBe('"a;b";c')
    expect(stringifyCsv([['=SUM(A1)', '+1', '-2', '@x', 'ok']], { protectFormulas: true })).toBe(`'=SUM(A1),'+1,'-2,'@x,ok`)
  })
})
