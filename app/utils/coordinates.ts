export interface LatLng {
  lat: number
  lng: number
}

export interface Dms {
  degrees: number
  minutes: number
  seconds: number
  hemisphere: 'N' | 'S' | 'E' | 'W'
}

/** Wraps a longitude into [-180, 180), e.g. after panning across the date line. */
export function normalizeLongitude(lng: number): number {
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
  return wrapped === -180 && lng > 0 ? 180 : wrapped
}

export function validateLatLng(point: LatLng): LatLng {
  if (!Number.isFinite(point.lat) || point.lat < -90 || point.lat > 90) throw new Error('The latitude must be between -90 and 90 degrees.')
  if (!Number.isFinite(point.lng) || point.lng < -180 || point.lng > 180) throw new Error('The longitude must be between -180 and 180 degrees.')
  return point
}

/** Splits a decimal angle into degrees, minutes and seconds, carrying rounding up (59.9999″ → next minute). */
export function toDms(value: number, axis: 'lat' | 'lng', secondDecimals = 2): Dms {
  const hemisphere = axis === 'lat' ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E')
  const factor = 10 ** secondDecimals
  // Work in whole units of the last decimal to avoid 60.00″ after rounding.
  let total = Math.round(Math.abs(value) * 3600 * factor)
  const degrees = Math.floor(total / (3600 * factor))
  total -= degrees * 3600 * factor
  const minutes = Math.floor(total / (60 * factor))
  total -= minutes * 60 * factor
  return { degrees, minutes, seconds: total / factor, hemisphere }
}

export function formatDms(value: number, axis: 'lat' | 'lng', secondDecimals = 2): string {
  const dms = toDms(value, axis, secondDecimals)
  return `${dms.degrees}° ${String(dms.minutes).padStart(2, '0')}′ ${dms.seconds.toFixed(secondDecimals).padStart(secondDecimals + 3, '0')}″ ${dms.hemisphere}`
}

/** Degrees and decimal minutes, as used by many GPS devices and in geocaching. */
export function formatDdm(value: number, axis: 'lat' | 'lng', minuteDecimals = 3): string {
  const hemisphere = axis === 'lat' ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E')
  const factor = 10 ** minuteDecimals
  const total = Math.round(Math.abs(value) * 60 * factor)
  const degrees = Math.floor(total / (60 * factor))
  const minutes = (total - degrees * 60 * factor) / factor
  return `${hemisphere} ${degrees}° ${minutes.toFixed(minuteDecimals).padStart(minuteDecimals + 3, '0')}′`
}

export function formatDecimal(point: LatLng, decimals = 6): string {
  return `${point.lat.toFixed(decimals)}, ${point.lng.toFixed(decimals)}`
}

export function formatPoint(point: LatLng) {
  return {
    decimal: formatDecimal(point),
    dms: `${formatDms(point.lat, 'lat')}, ${formatDms(point.lng, 'lng')}`,
    ddm: `${formatDdm(point.lat, 'lat')}, ${formatDdm(point.lng, 'lng')}`
  }
}

interface ParsedAngle {
  value: number
  hemisphere?: 'N' | 'S' | 'E' | 'W'
}

const NUM = String.raw`(\d+(?:[.,]\d+)?)`
// Minutes and seconds are only read after a degree sign, so “52.52 13.405” stays two numbers.
const ANGLE = new RegExp(
  String.raw`^([NSEWO])?\s*([+-])?\s*${NUM}\s*(?:°\s*(?:${NUM}\s*['′]?\s*(?:${NUM}\s*(?:″|"|'')?)?)?)?\s*([NSEWO])?$`,
  'i'
)

function parseAngle(text: string): ParsedAngle | undefined {
  const match = ANGLE.exec(text.trim())
  if (!match) return undefined
  const [, before, sign, d, m, s, after] = match
  if (before && after) return undefined
  const num = (v?: string) => (v === undefined ? 0 : Number(v.replace(',', '.')))
  const degrees = num(d)
  const minutes = num(m)
  const seconds = num(s)
  if (minutes >= 60 || seconds >= 60) return undefined
  if (m !== undefined && !Number.isInteger(degrees)) return undefined
  if (s !== undefined && !Number.isInteger(minutes)) return undefined
  let value = degrees + minutes / 60 + seconds / 3600
  // “O” is the German abbreviation for east (Ost).
  const letter = (before ?? after)?.toUpperCase().replace('O', 'E') as ParsedAngle['hemisphere']
  if (letter && sign) return undefined
  if (sign === '-' || letter === 'S' || letter === 'W') value = -value
  return { value, hemisphere: letter }
}

const trimSeparators = (part: string) => part.replace(/^[\s,;]+|[\s,;]+$/g, '')

function candidateSplits(text: string): [string, string][] {
  const candidates: [string, string][] = []
  const semicolon = text.split(/[;/]/)
  if (semicolon.length === 2) candidates.push([semicolon[0]!, semicolon[1]!])
  const commaSpace = text.split(/,\s+/)
  if (commaSpace.length === 2) candidates.push([commaSpace[0]!, commaSpace[1]!])
  const comma = text.split(',')
  if (comma.length === 2) candidates.push([comma[0]!, comma[1]!])

  const letters = [...text.matchAll(/[NSEWO]/gi)]
  if (letters.length === 2) {
    const [first, second] = letters
    if (/^\s*[NSEWO]/i.test(text)) {
      // Prefix style: “N 52.52 E 13.405”
      candidates.push([text.slice(0, second!.index), text.slice(second!.index)])
    } else {
      // Suffix style: “52.52 N 13.405 E”
      const end = first!.index + 1
      candidates.push([text.slice(0, end), text.slice(end)])
    }
  }
  const plain = /^([+-]?\d+(?:\.\d+)?)\s+([+-]?\d+(?:\.\d+)?)$/.exec(text)
  if (plain) candidates.push([plain[1]!, plain[2]!])
  return candidates.map(([a, b]) => [trimSeparators(a), trimSeparators(b)])
}

/**
 * Reads a coordinate pair in decimal degrees, DMS or degrees with decimal
 * minutes, e.g. “52.52, 13.405”, “52°31′12″N 13°24′18″E” or “N 52° 31.2 E 13° 24.3”.
 * Without hemisphere letters the order is latitude, longitude.
 */
export function parseCoordinates(input: string): LatLng {
  const text = input.trim()
    .replace(/[′’]/g, '′')
    .replace(/[″”]/g, '″')
    .replace(/º/g, '°')
  if (text === '') throw new Error('Enter a coordinate pair.')

  for (const [first, second] of candidateSplits(text)) {
    const a = parseAngle(first)
    const b = parseAngle(second)
    if (!a || !b) continue
    const axis = (h?: string) => (h === 'N' || h === 'S' ? 'lat' : h ? 'lng' : undefined)
    const axisA = axis(a.hemisphere)
    const axisB = axis(b.hemisphere)
    if (axisA && axisB && axisA === axisB) continue
    const swapped = axisA === 'lng' || axisB === 'lat'
    return validateLatLng(swapped ? { lat: b.value, lng: a.value } : { lat: a.value, lng: b.value })
  }
  throw new Error('Could not read the coordinates. Try “52.5200, 13.4050” or “52° 31′ 12″ N, 13° 24′ 18″ E”.')
}
