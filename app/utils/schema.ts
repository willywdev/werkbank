import { Validator, type OutputUnit } from '@cfworker/json-schema'

/**
 * Infers a JSON Schema (draft 2020-12) from an example value and validates
 * data against a schema. The validator does not use eval, so it works under
 * the site's Content Security Policy.
 */

export type JsonSchema = { [key: string]: unknown }

export interface InferOptions {
  /** Mark every property seen in all examples as required. */
  required: boolean
  /** Detect string formats such as date-time, email, uri and uuid. */
  formats: boolean
}

const FORMATS: [string, RegExp][] = [
  ['date-time', /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['time', /^\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/i],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['uri', /^[a-z][a-z0-9+.-]*:\/\/\S+$/i],
  ['ipv4', /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/]
]

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  return typeof value
}

function inferOne(value: unknown, options: InferOptions): JsonSchema {
  const type = typeOf(value)
  if (type === 'object') {
    const object = value as Record<string, unknown>
    const keys = Object.keys(object)
    const schema: JsonSchema = {
      type: 'object',
      properties: Object.fromEntries(keys.map(key => [key, inferOne(object[key], options)]))
    }
    if (options.required && keys.length) schema.required = keys
    return schema
  }
  if (type === 'array') {
    const items = (value as unknown[]).map(item => inferOne(item, options))
    return items.length ? { type: 'array', items: mergeSchemas(items, options) } : { type: 'array' }
  }
  if (type === 'string' && options.formats) {
    const format = FORMATS.find(([, re]) => re.test(value as string))?.[0]
    if (format) return { type, format }
  }
  return { type }
}

/** Combines the schemas of several array items into one. */
export function mergeSchemas(schemas: JsonSchema[], options: InferOptions): JsonSchema {
  const byType = new Map<string, JsonSchema[]>()
  for (const schema of schemas) {
    const type = schema.type as string
    byType.set(type, [...(byType.get(type) ?? []), schema])
  }
  // An array with integers and other numbers is an array of numbers.
  if (byType.has('integer') && byType.has('number')) {
    byType.set('number', [...byType.get('number')!, ...byType.get('integer')!])
    byType.delete('integer')
  }
  const merged = [...byType.entries()].map(([type, group]) => {
    if (type === 'object') {
      const properties: Record<string, JsonSchema[]> = {}
      for (const schema of group) {
        for (const [key, sub] of Object.entries(schema.properties as Record<string, JsonSchema>)) {
          (properties[key] ??= []).push(sub)
        }
      }
      const result: JsonSchema = {
        type: 'object',
        properties: Object.fromEntries(Object.entries(properties).map(([key, subs]) => [key, mergeSchemas(subs, options)]))
      }
      if (options.required) {
        const required = Object.keys(properties).filter(key => group.every(s => ((s.required as string[] | undefined) ?? []).includes(key)))
        if (required.length) result.required = required
      }
      return result
    }
    if (type === 'array') {
      const items = group.map(s => s.items as JsonSchema | undefined).filter((s): s is JsonSchema => !!s)
      return items.length ? { type: 'array', items: mergeSchemas(items, options) } : { type: 'array' }
    }
    const formats = new Set(group.map(s => s.format))
    return formats.size === 1 && group[0]!.format ? { type, format: group[0]!.format } : { type }
  })
  return merged.length === 1 ? merged[0]! : { anyOf: merged }
}

export function inferSchema(value: unknown, options: InferOptions = { required: true, formats: true }): JsonSchema {
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...inferOne(value, options) }
}

export interface SchemaError {
  /** JSON Pointer of the failing value, '' for the root. */
  location: string
  message: string
}

export function validateJson(schema: unknown, data: unknown): SchemaError[] {
  if (typeof schema !== 'boolean' && (typeof schema !== 'object' || schema === null || Array.isArray(schema))) {
    throw new TypeError('The schema must be a JSON object or a boolean.')
  }
  const result = new Validator(schema as JsonSchema | boolean, '2020-12', false).validate(data)
  // The validator reports each failure together with the keywords that led to it; the
  // deepest entries with an actual reason are the useful ones.
  const errors = result.errors.filter((e: OutputUnit) => !/^Property .* does not match schema\.$|^Items did not match schema\.$|^Instance does not match/.test(e.error))
  const list = (errors.length ? errors : result.errors).map((e: OutputUnit) => ({
    location: e.instanceLocation.replace(/^#/, ''),
    message: e.error
  }))
  return list.filter((e, i) => list.findIndex(o => o.location === e.location && o.message === e.message) === i)
}
