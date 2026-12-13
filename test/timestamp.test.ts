import { describe, expect, it } from 'vitest'
import {
  detectUnit, formatIsoInZone, formatOffset, isValidTimeZone, parseDateInput, parseTimestamp, relativeTime,
  timeZoneOffset, toTimestamps, zonedParts
} from '../app/utils/timestamp'

const SAMPLE = new Date('2023-11-14T22:13:20.000Z')

describe('parseTimestamp', () => {
  it('detects the unit from the number of digits', () => {
    expect(detectUnit('1700000000')).toBe('seconds')
    expect(detectUnit('1700000000000')).toBe('milliseconds')
    expect(detectUnit('1700000000000000')).toBe('microseconds')
    expect(detectUnit('1700000000000000000')).toBe('nanoseconds')
    expect(detectUnit('-86400')).toBe('seconds')
  })

  it('parses every unit to the same instant', () => {
    for (const input of ['1700000000', '1700000000000', '1700000000000000', '1700000000000000000']) {
      expect(parseTimestamp(input).date.toISOString()).toBe(SAMPLE.toISOString())
    }
  })

  it('handles fractions, negatives, separators and an explicit unit', () => {
    expect(parseTimestamp('1700000000.5').date.getTime()).toBe(1_700_000_000_500)
    expect(parseTimestamp('-1.5').date.getTime()).toBe(-1500)
    expect(parseTimestamp('1_700_000_000').date.getTime()).toBe(1_700_000_000_000)
    expect(parseTimestamp('60', 'milliseconds').date.getTime()).toBe(60)
  })

  it('rejects invalid and out-of-range input', () => {
    expect(() => parseTimestamp('abc')).toThrow(/whole number/)
    expect(() => parseTimestamp('1e9')).toThrow()
    expect(() => parseTimestamp('99999999999', 'milliseconds')).not.toThrow()
    expect(() => parseTimestamp('9999999999999999', 'seconds')).toThrow(/outside/)
  })
})

describe('time zones', () => {
  it('computes wall-clock parts and offsets including DST', () => {
    expect(zonedParts(SAMPLE, 'Europe/Berlin')).toEqual({ year: 2023, month: 11, day: 14, hour: 23, minute: 13, second: 20, millisecond: 0 })
    expect(timeZoneOffset(SAMPLE, 'Europe/Berlin')).toBe(60)
    expect(timeZoneOffset(new Date('2023-07-01T00:00:00Z'), 'Europe/Berlin')).toBe(120)
    expect(timeZoneOffset(SAMPLE, 'Asia/Kolkata')).toBe(330)
    expect(timeZoneOffset(SAMPLE, 'America/St_Johns')).toBe(-210)
  })

  it('formats ISO strings with offsets', () => {
    expect(formatIsoInZone(SAMPLE, 'UTC')).toBe('2023-11-14T22:13:20.000Z')
    expect(formatIsoInZone(SAMPLE, 'Europe/Berlin')).toBe('2023-11-14T23:13:20.000+01:00')
    expect(formatIsoInZone(new Date(-1500), 'UTC')).toBe('1969-12-31T23:59:58.500Z')
    expect(formatOffset(-210)).toBe('-03:30')
  })

  it('validates time zone names', () => {
    expect(isValidTimeZone('Europe/Berlin')).toBe(true)
    expect(isValidTimeZone('Mars/Olympus')).toBe(false)
  })
})

describe('parseDateInput', () => {
  it('reads wall-clock time in the selected zone', () => {
    expect(parseDateInput('2023-11-14 23:13:20', 'Europe/Berlin').toISOString()).toBe(SAMPLE.toISOString())
    expect(parseDateInput('2023-11-14', 'UTC').toISOString()).toBe('2023-11-14T00:00:00.000Z')
  })

  it('prefers an explicit offset over the zone', () => {
    expect(parseDateInput('2023-11-14T22:13:20Z', 'Asia/Tokyo').toISOString()).toBe(SAMPLE.toISOString())
    expect(parseDateInput('2023-11-14T23:43:20.000+01:30', 'UTC').toISOString()).toBe(SAMPLE.toISOString())
  })

  it('handles DST gaps and overlaps', () => {
    // 02:30 does not exist on 2024-03-31 in Berlin; it is moved forward to 03:30 CEST.
    expect(parseDateInput('2024-03-31 02:30', 'Europe/Berlin').toISOString()).toBe('2024-03-31T01:30:00.000Z')
    // 02:30 happens twice on 2024-10-27; the earlier (CEST) instant is used.
    expect(parseDateInput('2024-10-27 02:30', 'Europe/Berlin').toISOString()).toBe('2024-10-27T00:30:00.000Z')
  })

  it('rejects impossible dates', () => {
    expect(() => parseDateInput('2023-02-29', 'UTC')).toThrow(/28 days/)
    expect(() => parseDateInput('2024-13-01', 'UTC')).toThrow(/month/)
    expect(() => parseDateInput('2024-01-01 24:00', 'UTC')).toThrow(/time/)
    expect(() => parseDateInput('yesterday', 'UTC')).toThrow(/format/)
    expect(parseDateInput('2024-02-29', 'UTC').toISOString()).toBe('2024-02-29T00:00:00.000Z')
  })
})

describe('output helpers', () => {
  it('converts to all timestamp units', () => {
    expect(toTimestamps(new Date(1_700_000_000_123))).toEqual({
      seconds: '1700000000', milliseconds: '1700000000123', microseconds: '1700000000123000', nanoseconds: '1700000000123000000'
    })
    expect(toTimestamps(new Date(-1500)).seconds).toBe('-2')
  })

  it('describes relative time', () => {
    expect(relativeTime(new Date(SAMPLE.getTime() - 3 * 3_600_000), SAMPLE)).toBe('3 hours ago')
    expect(relativeTime(new Date(SAMPLE.getTime() + 2 * 86_400_000), SAMPLE)).toBe('in 2 days')
    expect(relativeTime(SAMPLE, SAMPLE)).toBe('now')
  })
})
