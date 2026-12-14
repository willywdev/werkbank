import { describe, expect, it } from 'vitest'
import { inferSchema, validateJson } from '../app/utils/schema'

describe('inferSchema', () => {
  it('infers types, required properties and formats', () => {
    expect(inferSchema({ id: 1, price: 1.5, name: 'x', mail: 'a@b.de', tags: ['a'], meta: null })).toEqual({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'object',
      properties: {
        id: { type: 'integer' },
        price: { type: 'number' },
        name: { type: 'string' },
        mail: { type: 'string', format: 'email' },
        tags: { type: 'array', items: { type: 'string' } },
        meta: { type: 'null' }
      },
      required: ['id', 'price', 'name', 'mail', 'tags', 'meta']
    })
  })

  it('merges array items and only requires keys present in every item', () => {
    const schema = inferSchema([{ a: 1, b: 'x' }, { a: 2.5 }])
    expect(schema.items).toEqual({
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'string' } },
      required: ['a']
    })
  })

  it('uses anyOf for mixed arrays', () => {
    expect(inferSchema(['a', 1], { required: true, formats: false }).items).toEqual({ anyOf: [{ type: 'string' }, { type: 'integer' }] })
  })

  it('produces schemas that accept their own example', () => {
    const example = { users: [{ id: 1, created: '2024-01-01T10:00:00Z', site: 'https://example.com' }] }
    expect(validateJson(inferSchema(example), example)).toEqual([])
  })
})

describe('validateJson', () => {
  const schema = { type: 'object', properties: { age: { type: 'integer', minimum: 0 } }, required: ['age', 'name'] }

  it('reports errors with their location', () => {
    const errors = validateJson(schema, { age: -1 })
    expect(errors.some(e => e.location === '' && /name/.test(e.message))).toBe(true)
    expect(errors.some(e => e.location === '/age')).toBe(true)
  })

  it('accepts valid data', () => {
    expect(validateJson(schema, { age: 3, name: 'x' })).toEqual([])
  })

  it('rejects a schema that is not an object', () => {
    expect(() => validateJson([], {})).toThrow(TypeError)
  })
})
