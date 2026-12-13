export type TimestampUnit = 'seconds' | 'milliseconds' | 'microseconds' | 'nanoseconds'

const UNIT_FACTOR_NS: Record<TimestampUnit, bigint> = {
  seconds: 1_000_000_000n,
  milliseconds: 1_000_000n,
  microseconds: 1_000n,
  nanoseconds: 1n
}

/** JavaScript dates cover ±8.64e15 ms around 1970. */
const MAX_MS = 8_640_000_000_000_000

/**
 * Guesses the unit from the number of digits, the way most APIs emit them:
 * up to 11 digits are seconds (until year 5138), 12–14 milliseconds,
 * 15–17 microseconds, longer values nanoseconds.
 */
export function detectUnit(digits: string): TimestampUnit {
  const length = digits.replace(/^-/, '').replace(/^0+(?=\d)/, '').length
  if (length <= 11) return 'seconds'
  if (length <= 14) return 'milliseconds'
  if (length <= 17) return 'microseconds'
  return 'nanoseconds'
}

export interface ParsedTimestamp {
  date: Date
  unit: TimestampUnit
}

export function parseTimestamp(input: string, unit: TimestampUnit | 'auto' = 'auto'): ParsedTimestamp {
  const value = input.trim().replace(/[_\s]/g, '')
  const match = /^(-?\d+)(?:\.(\d+))?$/.exec(value)
  if (!match) throw new Error('Enter a whole number, optionally with decimals, e.g. 1700000000.')
  const [, whole = '', fraction = ''] = match
  const resolved = unit === 'auto' ? detectUnit(whole) : unit
  const factor = UNIT_FACTOR_NS[resolved]
  // BigInt arithmetic keeps nanosecond inputs exact before reducing to milliseconds.
  const scale = 10n ** BigInt(fraction.length)
  const sign = whole.startsWith('-') ? -1n : 1n
  const ns = (BigInt(whole) * scale + sign * BigInt(fraction || '0')) * factor / scale
  const ms = Number(ns / 1_000_000n)
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) throw new Error('This timestamp is outside the range a date can represent.')
  return { date: new Date(ms), unit: resolved }
}

export interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
}

const partFormatters = new Map<string, Intl.DateTimeFormat>()
function partFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
    partFormatters.set(timeZone, formatter)
  }
  return formatter
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    partFormatter(timeZone)
    return true
  } catch {
    return false
  }
}

/** Wall-clock fields of an instant in the given IANA time zone. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts: Record<string, string> = {}
  for (const part of partFormatter(timeZone).formatToParts(date)) parts[part.type] = part.value
  const year = Number(parts.year)
  return {
    year: parts.era === 'BC' ? 1 - year : year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    millisecond: ((date.getTime() % 1000) + 1000) % 1000
  }
}

function utcFromParts(p: ZonedParts): number {
  const d = new Date(0)
  d.setUTCFullYear(p.year, p.month - 1, p.day)
  d.setUTCHours(p.hour, p.minute, p.second, p.millisecond)
  return d.getTime()
}

/** Offset of the time zone from UTC at that instant, in minutes (east positive). */
export function timeZoneOffset(date: Date, timeZone: string): number {
  const ms = date.getTime() - (((date.getTime() % 1000) + 1000) % 1000)
  return Math.round((utcFromParts({ ...zonedParts(new Date(ms), timeZone), millisecond: 0 }) - ms) / 60_000)
}

export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const abs = Math.abs(minutes)
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0')
}

function formatYear(year: number): string {
  if (year >= 0 && year <= 9999) return pad(year, 4)
  return (year < 0 ? '-' : '+') + pad(Math.abs(year), 6)
}

/** ISO 8601 with the zone's offset, e.g. 2023-11-14T23:13:20.000+01:00. */
export function formatIsoInZone(date: Date, timeZone: string): string {
  const p = zonedParts(date, timeZone)
  const offset = timeZoneOffset(date, timeZone)
  return `${formatYear(p.year)}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}.${pad(p.millisecond, 3)}${offset === 0 ? 'Z' : formatOffset(offset)}`
}

/**
 * Converts a wall-clock time in a time zone to an instant. In a DST gap the
 * time is shifted forward; in an overlap the earlier instant is used.
 */
export function zonedTimeToDate(p: ZonedParts, timeZone: string): Date {
  const local = utcFromParts(p)
  const candidates = new Set<number>()
  for (const probe of [local - 86_400_000, local, local + 86_400_000]) {
    candidates.add(local - timeZoneOffset(new Date(probe), timeZone) * 60_000)
  }
  const exact = [...candidates].filter(t => utcFromParts(zonedParts(new Date(t), timeZone)) === local).sort((a, b) => a - b)
  if (exact[0] !== undefined) return new Date(exact[0])
  // Inside a gap: apply the offset from before the transition, which moves the time forward.
  return new Date(local - timeZoneOffset(new Date(local - 86_400_000), timeZone) * 60_000)
}

const DATE_PATTERN = /^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i

/**
 * Parses ISO-like dates (“2024-03-31 02:30”, “2024-03-31T12:00:00Z”,
 * “2024-03-31T12:00+02:00”). Without an explicit offset the time is read
 * as wall-clock time in the given time zone.
 */
export function parseDateInput(input: string, timeZone: string): Date {
  const match = DATE_PATTERN.exec(input.trim())
  if (!match) throw new Error('Use the format YYYY-MM-DD HH:mm:ss, optionally with Z or an offset like +02:00.')
  const [, y, mo, d, h = '0', mi = '0', s = '0', frac = '', zone] = match
  const parts: ZonedParts = {
    year: Number(y),
    month: Number(mo),
    day: Number(d),
    hour: Number(h),
    minute: Number(mi),
    second: Number(s),
    millisecond: Number(frac.padEnd(3, '0').slice(0, 3))
  }
  if (parts.month < 1 || parts.month > 12) throw new Error('The month must be between 01 and 12.')
  const daysInMonth = new Date(Date.UTC(2000, parts.month, 0)).getUTCDate()
  const maxDay = parts.month === 2 ? (isLeapYear(parts.year) ? 29 : 28) : daysInMonth
  if (parts.day < 1 || parts.day > maxDay) throw new Error(`This month has only ${maxDay} days.`)
  if (parts.hour > 23 || parts.minute > 59 || parts.second > 59) throw new Error('The time must be between 00:00:00 and 23:59:59.')

  let date: Date
  if (zone) {
    const offset = zone.toUpperCase() === 'Z' ? 0 : parseOffset(zone)
    date = new Date(utcFromParts(parts) - offset * 60_000)
  } else {
    date = zonedTimeToDate(parts, timeZone)
  }
  if (Number.isNaN(date.getTime())) throw new Error('This date is outside the supported range.')
  return date
}

function parseOffset(zone: string): number {
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(zone)!
  const minutes = Number(m[2]) * 60 + Number(m[3])
  if (Number(m[2]) > 23 || Number(m[3]) > 59) throw new Error('The offset must be between -23:59 and +23:59.')
  return m[1] === '-' ? -minutes : minutes
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export interface TimestampValues {
  seconds: string
  milliseconds: string
  microseconds: string
  nanoseconds: string
}

export function toTimestamps(date: Date): TimestampValues {
  const ms = BigInt(date.getTime())
  const floorDiv = (a: bigint, b: bigint) => (a >= 0n || a % b === 0n ? a / b : a / b - 1n)
  return {
    seconds: floorDiv(ms, 1000n).toString(),
    milliseconds: ms.toString(),
    microseconds: (ms * 1000n).toString(),
    nanoseconds: (ms * 1_000_000n).toString()
  }
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365.2425 * 86_400_000],
  ['month', 30.436875 * 86_400_000],
  ['week', 7 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000]
]

/** “in 3 days”, “2 hours ago” relative to now. */
export function relativeTime(date: Date, now: Date): string {
  const diff = date.getTime() - now.getTime()
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(diff) >= size || unit === 'second') return format.format(Math.round(diff / size), unit)
  }
  return format.format(0, 'second')
}
