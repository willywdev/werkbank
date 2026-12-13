import { describe, expect, it } from 'vitest'
import { CRS_LIST, axisLabels, findCrs } from '../app/utils/crs'
import { formatValue, parseLine, transform, transformBatch } from '../app/utils/projection'

const BERLIN: [number, number] = [52.52, 13.405] // lat, lon

describe('CRS list', () => {
  it('contains the required systems with local definitions', () => {
    for (const code of ['EPSG:4326', 'EPSG:3857', 'EPSG:25832', 'EPSG:25833', 'EPSG:31466', 'EPSG:31467', 'EPSG:31468', 'EPSG:31469']) {
      expect(findCrs(code).proj).toMatch(/^\+proj=/)
    }
    expect(new Set(CRS_LIST.map(c => c.code)).size).toBe(CRS_LIST.length)
    expect(findCrs('EPSG:31468').proj).toContain('+lon_0=12 +k=1 +x_0=4500000')
    expect(() => findCrs('EPSG:1')).toThrow(/Unknown/)
  })

  it('labels axes in entry order', () => {
    expect(axisLabels(findCrs('EPSG:4326'))).toEqual(['Latitude', 'Longitude'])
    expect(axisLabels(findCrs('EPSG:4326'), true)).toEqual(['Longitude', 'Latitude'])
    expect(axisLabels(findCrs('EPSG:25832'))[0]).toMatch(/Easting/)
  })
})

describe('transform', () => {
  it('matches the closed-form Web Mercator formulas', () => {
    const R = 6378137
    const [lat, lon] = BERLIN
    const { pair } = transform(BERLIN, 'EPSG:4326', 'EPSG:3857')
    expect(pair[0]).toBeCloseTo(R * lon * Math.PI / 180, 3)
    expect(pair[1]).toBeCloseTo(R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), 3)
  })

  it('puts the central meridian at easting 500 000 m in UTM', () => {
    expect(transform([0, 9], 'EPSG:4326', 'EPSG:25832').pair[0]).toBeCloseTo(500000, 3)
    expect(transform([0, 9], 'EPSG:4326', 'EPSG:25832').pair[1]).toBeCloseTo(0, 3)
    // Meridian arc of GRS80 to 50° N is 5 540 847.04 m, scaled by k0 = 0.9996.
    const { pair } = transform([50, 15], 'EPSG:4326', 'EPSG:25833')
    expect(pair[0]).toBeCloseTo(500000, 3)
    expect(pair[1]).toBeCloseTo(5540847.04 * 0.9996, 0)
  })

  it('places Gauss-Krüger coordinates in the right zone', () => {
    const zones: [string, number, number][] = [['EPSG:31466', 6, 2], ['EPSG:31467', 9, 3], ['EPSG:31468', 12, 4], ['EPSG:31469', 15, 5]]
    for (const [code, meridian, zone] of zones) {
      const { pair } = transform([51, meridian], 'EPSG:4326', code)
      // Zone number prefix and roughly 500 km false easting; the datum shift moves the point by about 100 m.
      expect(Math.abs(pair[0] - (zone * 1e6 + 500000))).toBeLessThan(300)
      expect(pair[1]).toBeGreaterThan(5.64e6)
      expect(pair[1]).toBeLessThan(5.66e6)
    }
  })

  it('round-trips between every pair of systems', () => {
    const start = transform(BERLIN, 'EPSG:4326', 'EPSG:25833')
    for (const crs of CRS_LIST) {
      const there = transform(start.pair, 'EPSG:25833', crs.code)
      const back = transform(there.pair, crs.code, 'EPSG:25833')
      expect(back.pair[0]).toBeCloseTo(start.pair[0], 2)
      expect(back.pair[1]).toBeCloseTo(start.pair[1], 2)
      expect(there.wgs84.lat).toBeCloseTo(52.52, 6)
    }
  })

  it('treats ETRS89 and WGS 84 as identical at this accuracy', () => {
    expect(transform(BERLIN, 'EPSG:4326', 'EPSG:4258').pair).toEqual(BERLIN)
  })

  it('supports longitude-first input', () => {
    const latFirst = transform(BERLIN, 'EPSG:4326', 'EPSG:25833').pair
    const lonFirst = transform([13.405, 52.52], 'EPSG:4326', 'EPSG:25833', { longitudeFirst: true }).pair
    expect(lonFirst).toEqual(latFirst)
  })

  it('warns outside the area of use and rejects invalid input', () => {
    expect(transform(BERLIN, 'EPSG:4326', 'EPSG:25832').warnings[0]).toMatch(/outside the area of use of EPSG:25832/)
    expect(transform(BERLIN, 'EPSG:4326', 'EPSG:25833').warnings).toEqual([])
    expect(() => transform([95, 10], 'EPSG:4326', 'EPSG:3857')).toThrow(/latitude/)
    expect(() => transform([Number.NaN, 10], 'EPSG:4326', 'EPSG:3857')).toThrow(/numbers/)
    expect(() => transform([1e30, 1e30], 'EPSG:3857', 'EPSG:4326')).toThrow()
  })

  it('formats with centimetre-level precision', () => {
    expect(formatValue(13.123456789, findCrs('EPSG:4326'))).toBe('13.1234568')
    expect(formatValue(389000.12345, findCrs('EPSG:25833'))).toBe('389000.123')
  })
})

describe('batch', () => {
  it('parses separators and decimal commas', () => {
    expect(parseLine('52.52, 13.405')).toEqual({ pair: [52.52, 13.405], separator: ',' })
    expect(parseLine('52,52;13,405')).toEqual({ pair: [52.52, 13.405], separator: ';' })
    expect(parseLine('52.52\t13.405')).toEqual({ pair: [52.52, 13.405], separator: '\t' })
    expect(parseLine('  389000   5820000 ')).toEqual({ pair: [389000, 5820000], separator: ' ' })
    expect(() => parseLine('52,52, 13,405')).toThrow(/Ambiguous/)
    expect(() => parseLine('1;2;3')).toThrow(/two values/)
    expect(() => parseLine('a;b')).toThrow(/not a number/)
  })

  it('converts line by line, keeps a header and reports errors per line', () => {
    const result = transformBatch('lat;lon\n52,52;13,405\n\nfoo\n48.137, 11.575\n', 'EPSG:4326', 'EPSG:25832')
    expect(result.converted).toBe(2)
    expect(result.failed).toBe(1)
    expect(result.lines.map(l => l.line)).toEqual([2, 4, 5])
    expect(result.lines[1]!.error).toMatch(/two values/)
    const csv = result.csv.split('\n')
    expect(csv[0]).toBe('easting;northing')
    expect(csv[1]).toMatch(/^\d+\.\d{3};\d+\.\d{3}$/)
    expect(csv[4]).toMatch(/^691\d{3}\.\d{3}, 533\d{4}\.\d{3}$/)
  })

  it('names geographic target axes in the chosen order', () => {
    expect(transformBatch('x y\n389918 5819699', 'EPSG:25833', 'EPSG:4326').csv.split('\n')[0]).toBe('lat lon')
    expect(transformBatch('x,y\n389918,5819699', 'EPSG:25833', 'EPSG:4326', { longitudeFirst: true }).csv).toMatch(/^lon,lat\n13\.37770\d+, 52\.51627\d+$/)
  })

  it('limits the number of lines', () => {
    expect(() => transformBatch('1 2\n'.repeat(10_001), 'EPSG:3857', 'EPSG:4326')).toThrow(/At most/)
  })
})
