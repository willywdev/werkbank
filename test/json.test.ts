import { describe, expect, it } from 'vitest'
import { analyzeJson, formatJson, JsonSyntaxError, minifyJson } from '../app/utils/json'

function errorOf(input: string): JsonSyntaxError {
  try {
    analyzeJson(input)
  } catch (e) {
    if (e instanceof JsonSyntaxError) return e
    throw e
  }
  throw new Error('expected a syntax error')
}

describe('formatJson', () => {
  it('pretty-prints with 2 spaces by default', () => {
    expect(formatJson('{"a":1,"b":[true,null]}')).toBe('{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}')
  })

  it('supports 4 spaces and tabs', () => {
    expect(formatJson('{"a":1}', { indent: 4 })).toBe('{\n    "a": 1\n}')
    expect(formatJson('{"a":1}', { indent: 'tab' })).toBe('{\n\t"a": 1\n}')
  })

  it('sorts keys recursively but keeps array order', () => {
    expect(minifyJson('{"b":{"d":1,"c":2},"a":[3,1,2]}', true)).toBe('{"a":[3,1,2],"b":{"c":2,"d":1}}')
  })

  it('accepts primitives, Unicode and a byte order mark', () => {
    expect(formatJson('\uFEFF "Grüße 👋" ')).toBe('"Grüße 👋"')
    expect(minifyJson(' 42 ')).toBe('42')
  })
})

describe('minifyJson', () => {
  it('removes all insignificant whitespace', () => {
    expect(minifyJson('{\n  "a": [1, 2],\n  "b": "x y"\n}')).toBe('{"a":[1,2],"b":"x y"}')
  })
})

describe('analyzeJson errors', () => {
  it('reports line and column', () => {
    const error = errorOf('{\n  "a": 1\n  "b": 2\n}')
    expect(error.message).toBe('Expected “,” or “}” after the property value, found character “"” (line 3, column 3)')
    expect(error.line).toBe(3)
    expect(error.column).toBe(3)
  })

  it('detects common mistakes', () => {
    expect(errorOf('').message).toMatch(/empty/)
    expect(errorOf('[1,]').message).toMatch(/Trailing comma before “]”/)
    expect(errorOf('{"a":1,}').message).toMatch(/Trailing comma before “}”/)
    expect(errorOf('{a:1}').message).toMatch(/property name in double quotes/)
    expect(errorOf('{\'a\':1}').message).toMatch(/property name in double quotes/)
    expect(errorOf('[\'a\']').message).toMatch(/double quotes/)
    expect(errorOf('{"a" 1}').message).toMatch(/Expected “:”/)
    expect(errorOf('[01]').message).toMatch(/leading zeros/)
    expect(errorOf('[1.]').message).toMatch(/Invalid number/)
    expect(errorOf('"abc').message).toMatch(/Unterminated string \(line 1, column 1\)/)
    expect(errorOf('"a\tb"').message).toMatch(/control character/)
    expect(errorOf('"\\x"').message).toMatch(/Invalid escape/)
    expect(errorOf('"\\u12G4"').message).toMatch(/\\u escape/)
    expect(errorOf('{} {}').message).toMatch(/after the JSON value/)
    expect(errorOf('[tru]').message).toMatch(/expected a value/)
    expect(errorOf('[1, 2').message).toMatch(/end of input/)
  })

  it('agrees with JSON.parse on valid documents', () => {
    const docs = ['{"a":{"b":[1,-2.5e10,"\\u00e9\\n"]}}', '[]', '{}', 'null', '-0', '1E+2']
    for (const doc of docs) {
      expect(analyzeJson(doc).value).toEqual(JSON.parse(doc))
    }
  })
})

describe('unsafe integers', () => {
  it('flags integers that lose precision', () => {
    expect(analyzeJson('{"id":12345678901234567890,"ok":9007199254740991,"neg":-9007199254740993,"f":1.5e300}').unsafeIntegers)
      .toEqual(['12345678901234567890', '-9007199254740993'])
  })

  it('ignores numbers inside strings', () => {
    expect(analyzeJson('{"id":"12345678901234567890"}').unsafeIntegers).toEqual([])
  })
})
