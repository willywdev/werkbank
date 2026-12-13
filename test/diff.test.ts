import { describe, expect, it } from 'vitest'
import {
  diffLines, diffSequences, diffStats, diffWords, DiffTooLargeError, formatUnified, splitLines, MAX_DIFF_ITEMS
} from '../app/utils/diff'

/** Applies the edit script to a and checks that it yields b. */
function apply<T>(ops: ReturnType<typeof diffSequences<T>>): { old: T[], new: T[] } {
  return {
    old: ops.filter(o => o.type !== 'insert').map(o => o.item),
    new: ops.filter(o => o.type !== 'delete').map(o => o.item)
  }
}

describe('diffSequences', () => {
  it('finds the shortest edit script for the classic example', () => {
    const a = [...'ABCABBA']
    const b = [...'CBABAC']
    const ops = diffSequences(a, b)
    expect(ops.filter(o => o.type !== 'equal')).toHaveLength(5)
    expect(apply(ops)).toEqual({ old: a, new: b })
  })

  it('handles empty inputs', () => {
    expect(diffSequences([], [])).toEqual([])
    expect(diffSequences(['a'], []).map(o => o.type)).toEqual(['delete'])
    expect(diffSequences([], ['a']).map(o => o.type)).toEqual(['insert'])
  })

  it('reports identical sequences as equal', () => {
    expect(diffSequences([1, 2, 3], [1, 2, 3]).every(o => o.type === 'equal')).toBe(true)
  })

  it('reconstructs both inputs for random sequences', () => {
    let seed = 42
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % 4
    for (let run = 0; run < 200; run++) {
      const a = Array.from({ length: rand() * 3 }, rand)
      const b = Array.from({ length: rand() * 3 }, rand)
      const ops = diffSequences(a, b)
      expect(apply(ops)).toEqual({ old: a, new: b })
      // Index bookkeeping must be consistent.
      for (const op of ops) {
        if (op.oldIndex !== undefined) expect(a[op.oldIndex]).toBe(op.item)
        if (op.type === 'insert') expect(b[op.newIndex!]).toBe(op.item)
      }
    }
  })

  it('refuses inputs that are too large', () => {
    const big = Array.from({ length: MAX_DIFF_ITEMS + 1 }, (_, i) => i)
    expect(() => diffSequences(big, [])).toThrow(DiffTooLargeError)
  })

  it('refuses inputs that are too different', () => {
    const a = Array.from({ length: 4000 }, (_, i) => `a${i}`)
    const b = Array.from({ length: 4000 }, (_, i) => `b${i}`)
    expect(() => diffSequences(a, b)).toThrow(/too different/)
  })
})

describe('splitLines', () => {
  it('normalizes line endings and ignores one trailing newline', () => {
    expect(splitLines('a\r\nb\rc\n')).toEqual(['a', 'b', 'c'])
    expect(splitLines('')).toEqual([])
    expect(splitLines('\n')).toEqual([''])
  })
})

describe('diffLines', () => {
  it('produces line numbers for each side', () => {
    expect(diffLines('one\ntwo\nthree', 'one\n2\nthree\nfour')).toEqual([
      { type: 'equal', text: 'one', oldLine: 1, newLine: 1 },
      { type: 'delete', text: 'two', oldLine: 2 },
      { type: 'insert', text: '2', newLine: 2 },
      { type: 'equal', text: 'three', oldLine: 3, newLine: 3 },
      { type: 'insert', text: 'four', newLine: 4 }
    ])
  })

  it('can ignore whitespace and case', () => {
    const entries = diffLines('Hello  World\n', '  hello world', { ignoreWhitespace: true, ignoreCase: true })
    expect(entries).toEqual([{ type: 'equal', text: '  hello world', oldLine: 1, newLine: 1 }])
  })

  it('computes stats and a unified representation', () => {
    const entries = diffLines('a\nb', 'a\nc')
    expect(diffStats(entries)).toEqual({ additions: 1, deletions: 1, unchanged: 1 })
    expect(formatUnified(entries)).toBe('  a\n- b\n+ c')
  })
})

describe('diffWords', () => {
  it('marks changed words and merges adjacent segments', () => {
    expect(diffWords('The quick brown fox', 'The slow brown fox jumps')).toEqual([
      { type: 'equal', text: 'The ' },
      { type: 'delete', text: 'quick' },
      { type: 'insert', text: 'slow' },
      { type: 'equal', text: ' brown fox' },
      { type: 'insert', text: ' jumps' }
    ])
  })

  it('treats punctuation and Unicode letters as separate tokens', () => {
    expect(diffWords('Café, world!', 'Café; world!')).toEqual([
      { type: 'equal', text: 'Café' },
      { type: 'delete', text: ',' },
      { type: 'insert', text: ';' },
      { type: 'equal', text: ' world!' }
    ])
  })
})
