export class JsonSyntaxError extends Error {
  constructor(
    message: string,
    readonly position: number,
    readonly line: number,
    readonly column: number
  ) {
    super(`${message} (line ${line}, column ${column})`)
    this.name = 'JsonSyntaxError'
  }
}

function lineAndColumn(text: string, position: number): { line: number, column: number } {
  const before = text.slice(0, position)
  const line = before.split('\n').length
  const column = position - before.lastIndexOf('\n')
  return { line, column }
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER)

/**
 * Strict JSON scanner (RFC 8259). It produces the same error messages with
 * line and column in every browser and collects integers that JSON.parse
 * would silently round (beyond ±2^53 − 1).
 */
class Scanner {
  pos = 0
  readonly unsafeIntegers: string[] = []

  constructor(private readonly text: string) {}

  fail(message: string, position = this.pos): never {
    const { line, column } = lineAndColumn(this.text, position)
    throw new JsonSyntaxError(message, position, line, column)
  }

  describe(position = this.pos): string {
    const char = this.text[position]
    if (char === undefined) return 'end of input'
    return `character “${char}”`
  }

  skipWhitespace() {
    while (/[ \t\n\r]/.test(this.text[this.pos] ?? '')) this.pos++
  }

  document() {
    this.skipWhitespace()
    if (this.pos >= this.text.length) this.fail('The input is empty')
    this.value()
    this.skipWhitespace()
    if (this.pos < this.text.length) this.fail(`Unexpected ${this.describe()} after the JSON value`)
  }

  value() {
    const char = this.text[this.pos]
    if (char === '{') return this.object()
    if (char === '[') return this.array()
    if (char === '"') return this.string()
    if (char === '-' || (char !== undefined && char >= '0' && char <= '9')) return this.number()
    for (const literal of ['true', 'false', 'null']) {
      if (this.text.startsWith(literal, this.pos)) {
        this.pos += literal.length
        return
      }
    }
    if (char === undefined) this.fail('Unexpected end of input, expected a value')
    if (char === '\'') this.fail('Strings must use double quotes')
    this.fail(`Unexpected ${this.describe()}, expected a value`)
  }

  object() {
    this.pos++
    this.skipWhitespace()
    if (this.text[this.pos] === '}') {
      this.pos++
      return
    }
    for (;;) {
      this.skipWhitespace()
      if (this.text[this.pos] !== '"') {
        if (this.text[this.pos] === '}') this.fail('Trailing comma before “}”')
        this.fail(`Expected a property name in double quotes, found ${this.describe()}`)
      }
      this.string()
      this.skipWhitespace()
      if (this.text[this.pos] !== ':') this.fail(`Expected “:” after the property name, found ${this.describe()}`)
      this.pos++
      this.skipWhitespace()
      this.value()
      this.skipWhitespace()
      const next = this.text[this.pos]
      if (next === '}') {
        this.pos++
        return
      }
      if (next !== ',') this.fail(`Expected “,” or “}” after the property value, found ${this.describe()}`)
      this.pos++
    }
  }

  array() {
    this.pos++
    this.skipWhitespace()
    if (this.text[this.pos] === ']') {
      this.pos++
      return
    }
    for (;;) {
      this.skipWhitespace()
      if (this.text[this.pos] === ']') this.fail('Trailing comma before “]”')
      this.value()
      this.skipWhitespace()
      const next = this.text[this.pos]
      if (next === ']') {
        this.pos++
        return
      }
      if (next !== ',') this.fail(`Expected “,” or “]” after the array element, found ${this.describe()}`)
      this.pos++
    }
  }

  string() {
    const start = this.pos
    this.pos++
    for (;;) {
      const char = this.text[this.pos]
      if (char === undefined) this.fail('Unterminated string', start)
      if (char === '"') {
        this.pos++
        return
      }
      if (char < ' ') this.fail('Unescaped control character in string (use \\n, \\t, …)')
      if (char === '\\') {
        const escape = this.text[this.pos + 1]
        if (escape === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(this.text.slice(this.pos + 2, this.pos + 6))) {
            this.fail('Invalid \\u escape, expected four hex digits')
          }
          this.pos += 6
          continue
        }
        if (escape === undefined || !'"\\/bfnrt'.includes(escape)) {
          this.fail(`Invalid escape sequence “\\${escape ?? ''}”`)
        }
        this.pos += 2
        continue
      }
      this.pos++
    }
  }

  number() {
    const match = /^-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(this.text.slice(this.pos))
    if (!match) this.fail('Invalid number')
    const literal = match[0]
    const next = this.text[this.pos + literal.length]
    if (next !== undefined && /[0-9.eE]/.test(next)) {
      this.fail(literal === '0' || literal === '-0' ? 'Numbers must not have leading zeros' : 'Invalid number')
    }
    if (!match[1] && !match[2]) {
      const value = BigInt(literal)
      if (value > MAX_SAFE || value < -MAX_SAFE) this.unsafeIntegers.push(literal)
    }
    this.pos += literal.length
  }
}

export interface JsonAnalysis {
  value: unknown
  /** Integer literals that lose precision when parsed as JavaScript numbers. */
  unsafeIntegers: string[]
}

/** Validates strictly and parses. Throws JsonSyntaxError with line and column. */
export function analyzeJson(input: string): JsonAnalysis {
  const text = input.replace(/^\uFEFF/, '')
  const scanner = new Scanner(text)
  scanner.document()
  return { value: JSON.parse(text), unsafeIntegers: scanner.unsafeIntegers }
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map(key => [key, sortDeep((value as Record<string, unknown>)[key])])
    )
  }
  return value
}

export type JsonIndent = 2 | 4 | 'tab'

export interface FormatOptions {
  indent?: JsonIndent
  sortKeys?: boolean
}

export function formatJson(input: string, options: FormatOptions = {}): string {
  const { value } = analyzeJson(input)
  const indent = options.indent === 'tab' ? '\t' : (options.indent ?? 2)
  return JSON.stringify(options.sortKeys ? sortDeep(value) : value, null, indent)
}

export function minifyJson(input: string, sortKeys = false): string {
  const { value } = analyzeJson(input)
  return JSON.stringify(sortKeys ? sortDeep(value) : value)
}
