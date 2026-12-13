export type DiffType = 'equal' | 'insert' | 'delete'

export interface DiffOp<T> {
  type: DiffType
  /** Item from the old sequence (equal/delete) or the new sequence (insert). */
  item: T
  oldIndex?: number
  newIndex?: number
}

export const MAX_DIFF_ITEMS = 20_000
export const MAX_EDIT_DISTANCE = 3_000

export class DiffTooLargeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DiffTooLargeError'
  }
}

/**
 * Shortest edit script between two sequences (Myers, “An O(ND) Difference
 * Algorithm”). Common prefix and suffix are handled up front; the trace only
 * stores the diagonals −d…d of each step, so memory grows with D², not D·(N+M).
 */
export function diffSequences<T>(a: readonly T[], b: readonly T[], equals: (x: T, y: T) => boolean = Object.is): DiffOp<T>[] {
  if (a.length > MAX_DIFF_ITEMS || b.length > MAX_DIFF_ITEMS) {
    throw new DiffTooLargeError(`Each input may contain at most ${MAX_DIFF_ITEMS.toLocaleString('en')} lines or words.`)
  }
  let start = 0
  while (start < a.length && start < b.length && equals(a[start]!, b[start]!)) start++
  let endA = a.length
  let endB = b.length
  while (endA > start && endB > start && equals(a[endA - 1]!, b[endB - 1]!)) {
    endA--
    endB--
  }

  const ops: DiffOp<T>[] = []
  for (let i = 0; i < start; i++) ops.push({ type: 'equal', item: a[i]!, oldIndex: i, newIndex: i })
  ops.push(...myers(a, b, start, endA, start, endB, equals))
  for (let i = endA, j = endB; i < a.length; i++, j++) ops.push({ type: 'equal', item: a[i]!, oldIndex: i, newIndex: j })
  return ops
}

function myers<T>(a: readonly T[], b: readonly T[], a0: number, a1: number, b0: number, b1: number, equals: (x: T, y: T) => boolean): DiffOp<T>[] {
  const n = a1 - a0
  const m = b1 - b0
  const max = n + m
  if (max === 0) return []
  const offset = max + 1
  const v = new Int32Array(2 * max + 3)
  const trace: Int32Array[] = []
  let found = false

  for (let d = 0; d <= max && !found; d++) {
    if (d > MAX_EDIT_DISTANCE) {
      throw new DiffTooLargeError('The texts are too different to compare efficiently.')
    }
    trace.push(v.slice(offset - d, offset + d + 1))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!)
        ? v[offset + k + 1]!
        : v[offset + k - 1]! + 1
      let y = x - k
      while (x < n && y < m && equals(a[a0 + x]!, b[b0 + y]!)) {
        x++
        y++
      }
      v[offset + k] = x
      if (x >= n && y >= m) {
        found = true
        break
      }
    }
  }

  const ops: DiffOp<T>[] = []
  let x = n
  let y = m
  for (let d = trace.length - 1; d >= 0; d--) {
    if (d === 0) {
      while (x > 0 && y > 0) {
        x--
        y--
        ops.push({ type: 'equal', item: a[a0 + x]!, oldIndex: a0 + x, newIndex: b0 + y })
      }
      break
    }
    const vd = trace[d]!
    const at = (k: number) => vd[k + d]!
    const k = x - y
    const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1
    const prevX = at(prevK)
    const prevY = prevX - prevK
    while (x > prevX && y > prevY) {
      x--
      y--
      ops.push({ type: 'equal', item: a[a0 + x]!, oldIndex: a0 + x, newIndex: b0 + y })
    }
    if (x === prevX) {
      y--
      ops.push({ type: 'insert', item: b[b0 + y]!, newIndex: b0 + y })
    } else {
      x--
      ops.push({ type: 'delete', item: a[a0 + x]!, oldIndex: a0 + x })
    }
    x = prevX
    y = prevY
  }
  return ops.reverse()
}

export interface DiffOptions {
  ignoreWhitespace?: boolean
  ignoreCase?: boolean
}

export interface LineDiffEntry {
  type: DiffType
  text: string
  /** 1-based line numbers */
  oldLine?: number
  newLine?: number
}

export function splitLines(text: string): string[] {
  if (text === '') return []
  return text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
}

function normalizer(options: DiffOptions) {
  return (line: string) => {
    let value = options.ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line
    if (options.ignoreCase) value = value.toLowerCase()
    return value
  }
}

/** Line diff. Options only affect comparison; the original lines are shown. */
export function diffLines(oldText: string, newText: string, options: DiffOptions = {}): LineDiffEntry[] {
  const normalize = normalizer(options)
  const a = splitLines(oldText).map(text => ({ text, key: normalize(text) }))
  const b = splitLines(newText).map(text => ({ text, key: normalize(text) }))
  return diffSequences(a, b, (x, y) => x.key === y.key).map((op) => {
    if (op.type === 'insert') return { type: 'insert', text: op.item.text, newLine: op.newIndex! + 1 }
    if (op.type === 'delete') return { type: 'delete', text: op.item.text, oldLine: op.oldIndex! + 1 }
    return { type: 'equal', text: b[op.newIndex!]!.text, oldLine: op.oldIndex! + 1, newLine: op.newIndex! + 1 }
  })
}

export interface WordDiffSegment {
  type: DiffType
  text: string
}

const TOKEN_RE = /\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu

/** Word-level diff; consecutive segments of the same type are merged. */
export function diffWords(oldText: string, newText: string, options: DiffOptions = {}): WordDiffSegment[] {
  const normalize = normalizer(options)
  const tokens = (text: string) => (text.match(TOKEN_RE) ?? []).map(t => ({ text: t, key: /^\s+$/.test(t) && options.ignoreWhitespace ? ' ' : normalize(t) }))
  const segments: WordDiffSegment[] = []
  for (const op of diffSequences(tokens(oldText), tokens(newText), (x, y) => x.key === y.key)) {
    const last = segments.at(-1)
    if (last && last.type === op.type) last.text += op.item.text
    else segments.push({ type: op.type, text: op.item.text })
  }
  return segments
}

export interface DiffStats {
  additions: number
  deletions: number
  unchanged: number
}

export function diffStats(entries: readonly { type: DiffType }[]): DiffStats {
  return {
    additions: entries.filter(e => e.type === 'insert').length,
    deletions: entries.filter(e => e.type === 'delete').length,
    unchanged: entries.filter(e => e.type === 'equal').length
  }
}

/** Plain-text representation in the style of a unified diff (without hunk headers). */
export function formatUnified(entries: readonly LineDiffEntry[]): string {
  const prefix: Record<DiffType, string> = { equal: ' ', insert: '+', delete: '-' }
  return entries.map(e => `${prefix[e.type]} ${e.text}`).join('\n')
}
