import proj4 from 'proj4'
import { CRS_LIST, findCrs, type CrsDefinition } from './crs'

for (const crs of CRS_LIST) proj4.defs(crs.code, crs.proj)

/** Values in the order the user enters them: lat/lon (or lon/lat) for geographic, easting/northing for projected. */
export type Pair = [number, number]

export interface TransformOptions {
  /** Geographic coordinates are entered and shown as longitude, latitude. */
  longitudeFirst?: boolean
}

function toXy(pair: Pair, crs: CrsDefinition, options: TransformOptions): Pair {
  return crs.kind === 'geographic' && !options.longitudeFirst ? [pair[1], pair[0]] : pair
}

function fromXy(xy: Pair, crs: CrsDefinition, options: TransformOptions): Pair {
  return crs.kind === 'geographic' && !options.longitudeFirst ? [xy[1], xy[0]] : xy
}

function validateInput(pair: Pair, crs: CrsDefinition, options: TransformOptions) {
  if (!pair.every(Number.isFinite)) throw new Error('Both values must be numbers.')
  if (crs.kind === 'geographic') {
    const [lng, lat] = toXy(pair, crs, options)
    if (lat < -90 || lat > 90) throw new Error('The latitude must be between -90 and 90 degrees.')
    if (lng < -180 || lng > 180) throw new Error('The longitude must be between -180 and 180 degrees.')
  }
}

export interface TransformResult {
  pair: Pair
  /** The point in WGS 84, e.g. to show it on a map. */
  wgs84: { lat: number, lng: number }
  warnings: string[]
}

function outsideBounds(wgs84: { lat: number, lng: number }, crs: CrsDefinition): boolean {
  const [west, south, east, north] = crs.bounds
  return wgs84.lng < west - 0.5 || wgs84.lng > east + 0.5 || wgs84.lat < south - 0.5 || wgs84.lat > north + 0.5
}

export function transform(pair: Pair, fromCode: string, toCode: string, options: TransformOptions = {}): TransformResult {
  const from = findCrs(fromCode)
  const to = findCrs(toCode)
  validateInput(pair, from, options)
  const xy = toXy(pair, from, options)
  const [lng, lat] = proj4(from.code, 'EPSG:4326', xy)
  const out = proj4(from.code, to.code, xy) as Pair
  if (![lng, lat, ...out].every(Number.isFinite)) throw new Error('These coordinates cannot be transformed. Check the values and the source system.')
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) throw new Error('These coordinates are outside the valid range of the source system.')
  const wgs84 = { lat, lng }
  const warnings: string[] = []
  if (outsideBounds(wgs84, from)) warnings.push(`The point lies outside the area of use of ${from.code} (${from.area}).`)
  if (outsideBounds(wgs84, to)) warnings.push(`The point lies outside the area of use of ${to.code} (${to.area}); the result is distorted.`)
  return { pair: fromXy(out, to, options), wgs84, warnings }
}

export function formatValue(value: number, crs: CrsDefinition): string {
  return value.toFixed(crs.kind === 'geographic' ? 7 : 3)
}

export const BATCH_MAX_LINES = 10_000

type Separator = ';' | '\t' | ',' | ' '

/** Splits one line into two numbers. With ; or tab as separator, a comma is a decimal separator. */
export function parseLine(line: string): { pair: Pair, separator: Separator } {
  const text = line.trim()
  let separator: Separator
  let parts: string[]
  if (text.includes(';') || text.includes('\t')) {
    separator = text.includes(';') ? ';' : '\t'
    parts = text.split(separator).map(part => part.trim().replace(',', '.'))
  } else if ((text.match(/,/g) ?? []).length === 1) {
    separator = ','
    parts = text.split(',').map(part => part.trim())
  } else if (!text.includes(',')) {
    separator = ' '
    parts = text.split(/\s+/)
  } else {
    throw new Error('Ambiguous commas. Use a dot as decimal separator, or separate the values with ; or a tab.')
  }
  if (parts.length !== 2) throw new Error(`Expected two values, found ${parts.length}.`)
  const numbers = parts.map((part) => {
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(part)) throw new Error(`“${part}” is not a number.`)
    return Number(part)
  })
  return { pair: [numbers[0]!, numbers[1]!], separator }
}

export interface BatchLine {
  line: number
  input: string
  output?: string
  error?: string
}

export interface BatchResult {
  lines: BatchLine[]
  csv: string
  converted: number
  failed: number
}

function headerNames(crs: CrsDefinition, options: TransformOptions): [string, string] {
  if (crs.kind === 'projected') return ['easting', 'northing']
  return options.longitudeFirst ? ['lon', 'lat'] : ['lat', 'lon']
}

/** Transforms one point per line. A first line without numbers is treated as a header and renamed to the target axes. */
export function transformBatch(text: string, fromCode: string, toCode: string, options: TransformOptions = {}): BatchResult {
  const to = findCrs(toCode)
  const rawLines = text.split(/\r\n|\r|\n/)
  while (rawLines.length > 0 && rawLines.at(-1)!.trim() === '') rawLines.pop()
  if (rawLines.length > BATCH_MAX_LINES) throw new Error(`At most ${BATCH_MAX_LINES.toLocaleString('en')} lines at once.`)

  const lines: BatchLine[] = []
  const csv: string[] = []
  let converted = 0
  let failed = 0
  rawLines.forEach((input, index) => {
    if (input.trim() === '') {
      csv.push('')
      return
    }
    if (index === 0 && !/\d/.test(input)) {
      // Keep the header line, but name the target axes so the output is self-describing.
      const separator = input.includes(';') ? ';' : input.includes('\t') ? '\t' : input.includes(',') ? ',' : ' '
      csv.push(headerNames(to, options).join(separator))
      return
    }
    try {
      const { pair, separator } = parseLine(input)
      const result = transform(pair, fromCode, toCode, options)
      const glue = separator === ' ' ? ' ' : separator === ',' ? ', ' : separator
      const output = result.pair.map(value => formatValue(value, to)).join(glue)
      lines.push({ line: index + 1, input, output })
      csv.push(output)
      converted++
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e)
      lines.push({ line: index + 1, input, error })
      csv.push('')
      failed++
    }
  })
  return { lines, csv: csv.join('\n'), converted, failed }
}
