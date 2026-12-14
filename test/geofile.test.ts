import { describe, expect, it } from 'vitest'
import type { FeatureCollection } from 'geojson'
import { detectGeoFormat, geoStats, haversine, toFeatureCollection, toGpx, toKml } from '../app/utils/geofile'

const collection: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'A & B' }, geometry: { type: 'Point', coordinates: [13.4, 52.5] } },
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [1, 0]] } }
  ]
}

describe('geo files', () => {
  it('detects formats by extension and content', () => {
    expect(detectGeoFormat('x.gpx', '')).toBe('gpx')
    expect(detectGeoFormat('x.txt', '  <?xml version="1.0"?>\n<kml xmlns="">')).toBe('kml')
    expect(detectGeoFormat('x', '{"type":"Point"}')).toBe('geojson')
  })

  it('wraps geometries and features', () => {
    expect(toFeatureCollection({ type: 'Point', coordinates: [1, 2] }).features).toHaveLength(1)
    expect(() => toFeatureCollection({ foo: 1 })).toThrow()
  })

  it('measures distances', () => {
    expect(haversine([0, 0], [1, 0])).toBeCloseTo(111_195, -1)
    const stats = geoStats(collection)
    expect(stats).toMatchObject({ features: 2, points: 1, lines: 1, polygons: 0, bounds: [0, 0, 13.4, 52.5] })
    expect(stats.length).toBeCloseTo(111_195, -1)
  })

  it('writes GPX with waypoints and tracks', () => {
    const gpx = toGpx(collection)
    expect(gpx).toContain('<wpt lat="52.5" lon="13.4"><name>A &amp; B</name></wpt>')
    expect(gpx).toContain('<trkpt lat="0" lon="1"></trkpt>')
  })

  it('writes KML placemarks', () => {
    expect(toKml(collection)).toContain('<Placemark><name>A &amp; B</name><Point><coordinates>13.4,52.5</coordinates></Point></Placemark>')
  })
})
