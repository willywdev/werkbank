export interface TextStats {
  /** User-perceived characters (grapheme clusters), e.g. 👍🏽 counts as one. */
  characters: number
  charactersWithoutSpaces: number
  words: number
  lines: number
  sentences: number
  paragraphs: number
  bytes: number
  /** Minutes at 200 words per minute, rounded up. */
  readingMinutes: number
}

function count(segments: Iterable<Intl.SegmentData>, predicate: (s: Intl.SegmentData) => boolean = () => true): number {
  let n = 0
  for (const s of segments) if (predicate(s)) n++
  return n
}

export function textStats(text: string): TextStats {
  const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })
  const words = count(new Intl.Segmenter('en', { granularity: 'word' }).segment(text), s => s.isWordLike === true)
  return {
    characters: count(graphemes.segment(text)),
    charactersWithoutSpaces: count(graphemes.segment(text), s => !/^\s+$/.test(s.segment)),
    words,
    lines: text === '' ? 0 : text.split(/\r\n|\r|\n/).length,
    sentences: count(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text), s => /[\p{L}\p{N}]/u.test(s.segment)),
    paragraphs: text.split(/(?:\r?\n\s*){2,}/).filter(p => p.trim() !== '').length,
    bytes: new TextEncoder().encode(text).length,
    readingMinutes: Math.ceil(words / 200)
  }
}

/**
 * Splits identifiers and phrases into words: separators, camelCase
 * boundaries, acronyms (“XMLHttp” → XML, Http) and letter/digit changes.
 */
export function splitWords(text: string): string[] {
  return text
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .replace(/(\p{N})(\p{L})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()

export type CaseStyle
  = | 'upper' | 'lower' | 'title' | 'sentence'
    | 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant'

/** Converts each line separately, so lists of identifiers keep their structure. */
export function convertCase(text: string, style: CaseStyle): string {
  return text.split('\n').map((line) => {
    switch (style) {
      case 'upper':
        return line.toUpperCase()
      case 'lower':
        return line.toLowerCase()
      case 'title':
        return line.toLowerCase().replace(/(^|[\s\-–—/(“"'])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
      case 'sentence':
        return line.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
      default: {
        const words = splitWords(line)
        if (words.length === 0) return line
        if (style === 'camel') return words.map((w, i) => i === 0 ? w.toLowerCase() : capitalize(w)).join('')
        if (style === 'pascal') return words.map(capitalize).join('')
        if (style === 'snake') return words.map(w => w.toLowerCase()).join('_')
        if (style === 'kebab') return words.map(w => w.toLowerCase()).join('-')
        return words.map(w => w.toUpperCase()).join('_')
      }
    }
  }).join('\n')
}

export interface LineOptions {
  caseSensitive?: boolean
  /** Compare lines after trimming whitespace. */
  trim?: boolean
}

function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/)
}

/** Removes repeated lines, keeping the first occurrence and the original order. */
export function removeDuplicateLines(text: string, options: LineOptions = {}): { text: string, removed: number } {
  const { caseSensitive = true, trim = false } = options
  const seen = new Set<string>()
  const lines = splitLines(text)
  const kept = lines.filter((line) => {
    let key = trim ? line.trim() : line
    if (!caseSensitive) key = key.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { text: kept.join('\n'), removed: lines.length - kept.length }
}

export interface SortOptions extends LineOptions {
  descending?: boolean
  /** Natural order: “file2” before “file10”. */
  numeric?: boolean
  removeEmpty?: boolean
}

export function sortLines(text: string, options: SortOptions = {}): string {
  const { caseSensitive = false, trim = false, descending = false, numeric = true, removeEmpty = false } = options
  const collator = new Intl.Collator('en', { numeric, sensitivity: caseSensitive ? 'variant' : 'base', caseFirst: 'upper' })
  let lines = splitLines(text)
  if (removeEmpty) lines = lines.filter(line => line.trim() !== '')
  const key = (line: string) => (trim ? line.trim() : line)
  const sorted = [...lines].sort((a, b) => collator.compare(key(a), key(b)))
  return (descending ? sorted.reverse() : sorted).join('\n')
}

export function reverseLines(text: string): string {
  return splitLines(text).reverse().join('\n')
}

export function removeEmptyLines(text: string): string {
  return splitLines(text).filter(line => line.trim() !== '').join('\n')
}

export function trimLines(text: string): string {
  return splitLines(text).map(line => line.trim()).join('\n')
}
