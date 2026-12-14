/**
 * Lazy access to the GPT tokenizers from gpt-tokenizer. Each encoding is a
 * few megabytes, so it is only downloaded (from this site) when a tool needs it.
 */

export type EncodingName = 'o200k_base' | 'cl100k_base'

export const ENCODINGS: { id: EncodingName, label: string }[] = [
  { id: 'o200k_base', label: 'o200k_base (GPT-4o and newer)' },
  { id: 'cl100k_base', label: 'cl100k_base (GPT-4, GPT-3.5)' }
]

export interface Tokenizer {
  encode: (text: string) => number[]
  decode: (tokens: number[]) => string
  countTokens: (text: string) => number
}

const cache = new Map<EncodingName, Promise<Tokenizer>>()

export function loadTokenizer(name: EncodingName): Promise<Tokenizer> {
  let tokenizer = cache.get(name)
  if (!tokenizer) {
    tokenizer = (name === 'o200k_base'
      ? import('gpt-tokenizer/encoding/o200k_base')
      : import('gpt-tokenizer/encoding/cl100k_base')
    ).then(m => ({ encode: m.encode, decode: m.decode, countTokens: m.countTokens }))
    cache.set(name, tokenizer)
  }
  return tokenizer
}

/** Rough count for when no tokenizer is loaded: about four characters per token in English text. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

export const CONTEXT_WINDOWS = [8_000, 32_000, 128_000, 200_000, 1_000_000]
