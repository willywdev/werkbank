/**
 * Splits text into chunks of a maximum length with overlap, preferring
 * paragraph, line, sentence and word boundaries (in that order). The length
 * function decides the unit: characters by default, tokens when a tokenizer
 * is passed in.
 */

export type LengthFunction = (text: string) => number

export interface ChunkOptions {
  /** Maximum length of a chunk. */
  size: number
  /** Length repeated from the end of the previous chunk. */
  overlap: number
  length?: LengthFunction
}

export interface Chunk {
  index: number
  text: string
  length: number
}

const SEPARATORS = ['\n\n', '\n', '. ', '? ', '! ', '; ', ', ', ' ']

export const characterLength: LengthFunction = text => [...text].length

/** Breaks text into pieces no longer than `size`; separators stay attached to the piece before them. */
function split(text: string, size: number, length: LengthFunction, separators: string[]): string[] {
  if (length(text) <= size) return [text]
  const [separator, ...rest] = separators
  if (separator === undefined) {
    // No boundary left: cut hard by characters.
    const chars = [...text]
    const pieces: string[] = []
    let current = ''
    for (const char of chars) {
      if (current && length(current + char) > size) {
        pieces.push(current)
        current = ''
      }
      current += char
    }
    if (current) pieces.push(current)
    return pieces
  }
  const parts = text.split(separator)
  const pieces: string[] = []
  parts.forEach((part, i) => {
    const piece = i < parts.length - 1 ? part + separator : part
    if (piece) pieces.push(...split(piece, size, length, rest))
  })
  return pieces
}

export function chunkText(text: string, options: ChunkOptions): Chunk[] {
  const length = options.length ?? characterLength
  const size = Math.floor(options.size)
  const overlap = Math.floor(options.overlap)
  if (!(size >= 1)) throw new RangeError('The chunk size must be at least 1.')
  if (!(overlap >= 0) || overlap >= size) throw new RangeError('The overlap must be at least 0 and smaller than the chunk size.')
  if (!text.trim()) return []

  const pieces = split(text, size, length, SEPARATORS)
  const chunks: string[] = []
  let current: string[] = []
  const joined = () => current.join('')

  for (const piece of pieces) {
    if (current.length && length(joined() + piece) > size) {
      chunks.push(joined())
      // Keep trailing pieces as overlap while they fit together with the next piece.
      const kept: string[] = []
      for (let i = current.length - 1; i >= 0; i--) {
        const candidate = [current[i]!, ...kept]
        const candidateText = candidate.join('')
        if (length(candidateText) > overlap || length(candidateText + piece) > size) break
        kept.unshift(current[i]!)
      }
      current = kept
    }
    current.push(piece)
  }
  if (current.length) chunks.push(joined())

  return chunks
    .map(chunk => chunk.trim())
    .filter(Boolean)
    .map((chunk, index) => ({ index, text: chunk, length: length(chunk) }))
}
