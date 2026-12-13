import { describe, expect, it } from 'vitest'
import {
  formatDdm, formatDecimal, formatDms, formatPoint, normalizeLongitude, parseCoordinates, toDms, validateLatLng
} from '../app/utils/coordinates'

const close = (actual: { lat: number, lng: number }, lat: number, lng: number) => {
  expect(actual.lat).toBeCloseTo(lat, 6)
  expect(actual.lng).toBeCloseTo(lng, 6)
}

describe('formatting', () => {
  it('converts decimal degrees to DMS', () => {
    expect(toDms(52.52, 'lat')).toEqual({ degrees: 52, minutes: 31, seconds: 12, hemisphere: 'N' })
    expect(formatDms(13.405, 'lng')).toBe('13° 24′ 18.00″ E')
    expect(formatDms(-33.8688, 'lat')).toBe('33° 52′ 07.68″ S')
    expect(formatDms(-0.5, 'lng')).toBe('0° 30′ 00.00″ W')
  })

  it('carries rounded seconds into minutes and degrees', () => {
    expect(formatDms(10.9999999, 'lat')).toBe('11° 00′ 00.00″ N')
    expect(toDms(0.0166666, 'lat', 0)).toEqual({ degrees: 0, minutes: 1, seconds: 0, hemisphere: 'N' })
  })

  it('formats degrees with decimal minutes and plain decimals', () => {
    expect(formatDdm(52.52, 'lat')).toBe('N 52° 31.200′')
    expect(formatDdm(-122.4194, 'lng')).toBe('W 122° 25.164′')
    expect(formatDecimal({ lat: 52.52, lng: 13.405 })).toBe('52.520000, 13.405000')
    expect(formatPoint({ lat: 52.52, lng: 13.405 }).dms).toBe('52° 31′ 12.00″ N, 13° 24′ 18.00″ E')
  })

  it('wraps longitudes and validates ranges', () => {
    expect(normalizeLongitude(190)).toBe(-170)
    expect(normalizeLongitude(-190)).toBe(170)
    expect(normalizeLongitude(540)).toBe(180)
    expect(normalizeLongitude(13.4)).toBeCloseTo(13.4)
    expect(() => validateLatLng({ lat: 91, lng: 0 })).toThrow(/latitude/)
    expect(() => validateLatLng({ lat: 0, lng: 181 })).toThrow(/longitude/)
  })
})

describe('parseCoordinates', () => {
  it('reads decimal degrees in common separators', () => {
    close(parseCoordinates('52.52, 13.405'), 52.52, 13.405)
    close(parseCoordinates('52.52 13.405'), 52.52, 13.405)
    close(parseCoordinates('52,52; 13,405'), 52.52, 13.405)
    close(parseCoordinates('-33.8688,151.2093'), -33.8688, 151.2093)
  })

  it('reads hemisphere letters in any position and order', () => {
    close(parseCoordinates('52.52 N, 13.405 E'), 52.52, 13.405)
    close(parseCoordinates('N 52.52 E 13.405'), 52.52, 13.405)
    close(parseCoordinates('13.405E 52.52N'), 52.52, 13.405)
    close(parseCoordinates('33.8688 S 151.2093 E'), -33.8688, 151.2093)
    close(parseCoordinates('52.52N 13.405O'), 52.52, 13.405)
  })

  it('reads DMS and degrees with decimal minutes', () => {
    close(parseCoordinates('52°31′12″N 13°24′18″E'), 52.52, 13.405)
    close(parseCoordinates(`52°31'12"N, 13°24'18"E`), 52.52, 13.405)
    close(parseCoordinates('52° 31′ 12.00″ N, 13° 24′ 18.00″ E'), 52.52, 13.405)
    close(parseCoordinates('N 52° 31.200′, E 13° 24.300′'), 52.52, 13.405)
    close(parseCoordinates('S 33° 52.128 E 151° 12.558'), -33.8688, 151.2093)
  })

  it('round-trips its own output formats', () => {
    const point = { lat: -12.345678, lng: 98.765432 }
    const formats = formatPoint(point)
    for (const text of [formats.decimal, formats.dms, formats.ddm]) {
      const parsed = parseCoordinates(text)
      // The coarsest format (0.001 minutes) is precise to about 1e-5 degrees.
      expect(Math.abs(parsed.lat - point.lat)).toBeLessThan(1e-5)
      expect(Math.abs(parsed.lng - point.lng)).toBeLessThan(1e-5)
    }
  })

  it('rejects invalid input', () => {
    expect(() => parseCoordinates('')).toThrow(/Enter/)
    expect(() => parseCoordinates('hello world')).toThrow(/Could not read/)
    expect(() => parseCoordinates('52.52')).toThrow(/Could not read/)
    expect(() => parseCoordinates('95, 13')).toThrow(/latitude/)
    expect(() => parseCoordinates('52°75′ N 13° E')).toThrow(/Could not read/)
    expect(() => parseCoordinates('52 N 13 N')).toThrow(/Could not read/)
  })
})
