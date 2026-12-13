import { describe, expect, it } from 'vitest'
import {
  convertCase, removeDuplicateLines, removeEmptyLines, reverseLines, sortLines, splitWords, textStats, trimLines
} from '../app/utils/text'

describe('textStats', () => {
  it('counts characters, words, lines, sentences and paragraphs', () => {
    const stats = textStats('Hello world. How are you?\n\nSecond paragraph here!')
    expect(stats).toMatchObject({ words: 8, lines: 3, sentences: 3, paragraphs: 2, characters: 49, charactersWithoutSpaces: 41 })
  })

  it('counts grapheme clusters and UTF-8 bytes', () => {
    const stats = textStats('👍🏽 é')
    expect(stats.characters).toBe(3)
    expect(stats.bytes).toBe(11)
  })

  it('handles empty text', () => {
    expect(textStats('')).toEqual({
      characters: 0, charactersWithoutSpaces: 0, words: 0, lines: 0, sentences: 0, paragraphs: 0, bytes: 0, readingMinutes: 0
    })
  })

  it('estimates reading time', () => {
    expect(textStats('word '.repeat(401)).readingMinutes).toBe(3)
  })
})

describe('splitWords', () => {
  it('splits separators, camelCase, acronyms and digits', () => {
    expect(splitWords('XMLHttpRequest')).toEqual(['XML', 'Http', 'Request'])
    expect(splitWords('user_id-value  name')).toEqual(['user', 'id', 'value', 'name'])
    expect(splitWords('version2Beta')).toEqual(['version', '2', 'Beta'])
    expect(splitWords('  --  ')).toEqual([])
  })
})

describe('convertCase', () => {
  const input = 'hello World example'

  it('converts to programming case styles', () => {
    expect(convertCase(input, 'camel')).toBe('helloWorldExample')
    expect(convertCase(input, 'pascal')).toBe('HelloWorldExample')
    expect(convertCase(input, 'snake')).toBe('hello_world_example')
    expect(convertCase(input, 'kebab')).toBe('hello-world-example')
    expect(convertCase(input, 'constant')).toBe('HELLO_WORLD_EXAMPLE')
    expect(convertCase('parseHTTPResponse', 'snake')).toBe('parse_http_response')
  })

  it('converts to text case styles', () => {
    expect(convertCase('the QUICK brown-fox', 'title')).toBe('The Quick Brown-Fox')
    expect(convertCase('HELLO. how ARE you? fine', 'sentence')).toBe('Hello. How are you? Fine')
    expect(convertCase('Ärger', 'upper')).toBe('ÄRGER')
    expect(convertCase('ÉCOLE', 'lower')).toBe('école')
  })

  it('works line by line and keeps empty lines', () => {
    expect(convertCase('first name\n\nlast name', 'camel')).toBe('firstName\n\nlastName')
  })
})

describe('line operations', () => {
  it('removes duplicate lines keeping the first occurrence', () => {
    expect(removeDuplicateLines('b\na\nb\nA\na')).toEqual({ text: 'b\na\nA', removed: 2 })
    expect(removeDuplicateLines('b\na\nA \nb', { caseSensitive: false, trim: true })).toEqual({ text: 'b\na', removed: 2 })
    expect(removeDuplicateLines('')).toEqual({ text: '', removed: 0 })
  })

  it('sorts naturally and case-insensitively by default', () => {
    expect(sortLines('file10\nfile2\nFile1')).toBe('File1\nfile2\nfile10')
    expect(sortLines('b\na\nc', { descending: true })).toBe('c\nb\na')
    expect(sortLines('10\n9', { numeric: false })).toBe('10\n9')
    expect(sortLines('b\n\na', { removeEmpty: true })).toBe('a\nb')
  })

  it('handles Windows line endings', () => {
    expect(sortLines('b\r\na')).toBe('a\nb')
  })

  it('reverses, trims and removes empty lines', () => {
    expect(reverseLines('1\n2\n3')).toBe('3\n2\n1')
    expect(trimLines('  a \n\tb')).toBe('a\nb')
    expect(removeEmptyLines('a\n \n\nb')).toBe('a\nb')
  })
})
