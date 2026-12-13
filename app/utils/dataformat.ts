import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { detectDelimiter, parseCsv, stringifyCsv, type Delimiter } from './csv'

export type DataFormat = 'json' | 'yaml' | 'csv' | 'tsv'

export const DATA_FORMATS: { id: DataFormat, label: string, extension: string, mime: string }[] = [
  { id: 'json', label: 'JSON', extension: 'json', mime: 'application/json' },
  { id: 'yaml', label: 'YAML', extension: 'yaml', mime: 'application/yaml' },
  { id: 'csv', label: 'CSV', extension: 'csv', mime: 'text/csv' },
  { id: 'tsv', label: 'TSV', extension: 'tsv', mime: 'text/tab-separated-values' }
]

export const DATA_MAX_BYTES = 10 * 1024 * 1024

export interface ConvertOptions {
  /** CSV input: “auto” detects , ; tab or |. */
  csvDelimiter?: Delimiter | 'auto'
  /** CSV output delimiter (TSV always uses tabs). */
  csvOutputDelimiter?: Delimiter
  /** Read numbers, true/false and empty cells as typed values instead of strings. */
  inferTypes?: boolean
  /** Turn columns like “address.city” into nested objects and back. */
  nestKeys?: boolean
  indent?: number
  protectFormulas?: boolean
}

type Row = Record<string, unknown>

const isPlainObject = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Only canonical numbers become numbers, so “007”, “1e3” or “12,5” stay text. */
function inferValue(cell: string): unknown {
  if (cell === '') return null
  if (cell === 'true') return true
  if (cell === 'false') return false
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(cell)) {
    const number = Number(cell)
    if (Number.isSafeInteger(number) || (!Number.isInteger(number) && String(number) === cell)) return number
  }
  return cell
}

function setPath(target: Row, path: string[], value: unknown) {
  let node = target
  path.slice(0, -1).forEach((key) => {
    if (!isPlainObject(node[key])) node[key] = {}
    node = node[key] as Row
  })
  node[path.at(-1)!] = value
}

/** Header names must be unique and non-empty to become object keys. */
export function uniqueHeaders(header: string[]): string[] {
  const seen = new Map<string, number>()
  return header.map((raw, index) => {
    const name = raw.trim() || `column_${index + 1}`
    const count = (seen.get(name) ?? 0) + 1
    seen.set(name, count)
    return count === 1 ? name : `${name}_${count}`
  })
}

export function tableToObjects(rows: string[][], options: ConvertOptions = {}): Row[] {
  const [header, ...body] = rows.filter(row => !(row.length === 1 && row[0] === ''))
  if (!header) return []
  const keys = uniqueHeaders(header)
  return body.map((cells, index) => {
    if (cells.length > keys.length) throw new Error(`Row ${index + 2} has ${cells.length} values, but the header has ${keys.length} columns.`)
    const object: Row = {}
    keys.forEach((key, column) => {
      const cell = cells[column] ?? ''
      const value = options.inferTypes ? inferValue(cell) : cell
      if (options.nestKeys && key.includes('.') && !key.startsWith('.') && !key.endsWith('.')) setPath(object, key.split('.'), value)
      else object[key] = value
    })
    return object
  })
}

function flatten(value: Row, nest: boolean, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [key, child] of Object.entries(value)) {
    const name = prefix ? `${prefix}.${key}` : key
    if (nest && isPlainObject(child) && Object.keys(child).length > 0) flatten(child, nest, name, out)
    else out[name] = child
  }
  return out
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value)
  return JSON.stringify(value)
}

/** Arrays of objects become rows; nested objects become “a.b” columns, arrays stay JSON text. */
export function objectsToTable(data: unknown, options: ConvertOptions = {}): string[][] {
  const items = Array.isArray(data) ? data : [data]
  if (items.length === 0) return []
  if (items.every(Array.isArray)) return (items as unknown[][]).map(row => row.map(cellText))
  if (!items.every(isPlainObject)) {
    throw new Error('Only a list of objects (or a single object) can be turned into a table.')
  }
  const flat = items.map(item => flatten(item, options.nestKeys ?? true))
  const columns: string[] = []
  const known = new Set<string>()
  for (const row of flat) {
    for (const key of Object.keys(row)) {
      if (!known.has(key)) {
        known.add(key)
        columns.push(key)
      }
    }
  }
  return [columns, ...flat.map(row => columns.map(column => cellText(row[column])))]
}

export function parseData(text: string, format: DataFormat, options: ConvertOptions = {}): unknown {
  if (new TextEncoder().encode(text).length > DATA_MAX_BYTES) throw new Error('The input is larger than 10 MB.')
  if (format === 'json') {
    try {
      return JSON.parse(text)
    } catch (e) {
      throw new Error(`Invalid JSON: ${e instanceof Error ? e.message : String(e)}`, { cause: e })
    }
  }
  if (format === 'yaml') {
    try {
      // The default alias limit stops “billion laughs” expansion attacks.
      return parseYaml(text, { prettyErrors: true, uniqueKeys: true })
    } catch (e) {
      throw new Error(`Invalid YAML: ${e instanceof Error ? e.message : String(e)}`, { cause: e })
    }
  }
  const delimiter = format === 'tsv' ? '\t' : options.csvDelimiter && options.csvDelimiter !== 'auto' ? options.csvDelimiter : detectDelimiter(text)
  return tableToObjects(parseCsv(text, delimiter), options)
}

export function serializeData(data: unknown, format: DataFormat, options: ConvertOptions = {}): string {
  const indent = options.indent ?? 2
  if (format === 'json') return JSON.stringify(data, null, indent) ?? 'null'
  if (format === 'yaml') return stringifyYaml(data, { indent: Math.max(indent, 1) })
  const delimiter = format === 'tsv' ? '\t' : options.csvOutputDelimiter ?? ','
  return stringifyCsv(objectsToTable(data, options), { delimiter, protectFormulas: options.protectFormulas })
}

export function convertData(text: string, from: DataFormat, to: DataFormat, options: ConvertOptions = {}): string {
  return serializeData(parseData(text, from, options), to, options)
}

export function guessFormat(filename: string, text: string): DataFormat | undefined {
  const extension = /\.([a-z]+)$/i.exec(filename)?.[1]?.toLowerCase()
  if (extension === 'json' || extension === 'geojson') return 'json'
  if (extension === 'yaml' || extension === 'yml') return 'yaml'
  if (extension === 'csv') return 'csv'
  if (extension === 'tsv' || extension === 'tab') return 'tsv'
  const start = text.trimStart()[0]
  if (start === '{' || start === '[') return 'json'
  return undefined
}
