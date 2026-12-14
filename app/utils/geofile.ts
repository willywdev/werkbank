/**
 * Reading GPX, KML and GeoJSON into GeoJSON, writing GeoJSON back out as GPX
 * or KML, and simple statistics. Parsing GPX and KML uses @tmcw/togeojson
 * with the browser's DOMParser.
 */

import type { Feature, FeatureCollection, Geometry, Position } from 'geojson'

export type GeoFormat = 'geojson' | 'gpx' | 'kml'

export const GEO_MAX_BYTES = 50 * 1024 * 1024

export function detectGeoFormat(filename: string, text: string): GeoFormat | undefined {
  const extension = filename.toLowerCase().split('.').pop()
  if (extension === 'gpx' || extension === 'kml') return extension
  if (extension === 'geojson' || extension === 'json') return 'geojson'
  const start = text.trimStart().slice(0, 500)
  if (start.startsWith('{')) return 'geojson'
  if (/<gpx[\s>]/i.test(start)) return 'gpx'
  if (/<kml[\s>]/i.test(start)) return 'kml'
  return undefined
}

/** Wraps any valid GeoJSON object into a FeatureCollection. */
export function toFeatureCollection(value: unknown): FeatureCollection {
  const object = value as { type?: string }
  if (!object || typeof object !== 'object' || typeof object.type !== 'string') throw new Error('This is not GeoJSON: the "type" member is missing.')
  if (object.type === 'FeatureCollection') {
    const features = (value as FeatureCollection).features
    if (!Array.isArray(features)) throw new Error('The FeatureCollection has no "features" array.')
    return value as FeatureCollection
  }
  if (object.type === 'Feature') return { type: 'FeatureCollection', features: [value as Feature] }
  const geometryTypes = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection']
  if (geometryTypes.includes(object.type)) {
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: value as Geometry }] }
  }
  throw new Error(`Unknown GeoJSON type “${object.type}”.`)
}

export async function parseGeoFile(text: string, format: GeoFormat): Promise<FeatureCollection> {
  if (format === 'geojson') return toFeatureCollection(JSON.parse(text))
  const { gpx, kml } = await import('@tmcw/togeojson')
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error(`The ${format.toUpperCase()} file is not valid XML.`)
  return (format === 'gpx' ? gpx(doc) : kml(doc)) as FeatureCollection
}

const EARTH_RADIUS = 6_371_008.8

/** Great-circle distance in meters between two [lng, lat] positions. */
export function haversine(a: Position, b: Position): number {
  const rad = Math.PI / 180
  const dLat = (b[1]! - a[1]!) * rad
  const dLng = (b[0]! - a[0]!) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1]! * rad) * Math.cos(b[1]! * rad) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

function lineLength(line: Position[]): number {
  let total = 0
  for (let i = 1; i < line.length; i++) total += haversine(line[i - 1]!, line[i]!)
  return total
}

function lines(geometry: Geometry | null): Position[][] {
  if (!geometry) return []
  switch (geometry.type) {
    case 'LineString': return [geometry.coordinates]
    case 'MultiLineString': return geometry.coordinates
    case 'GeometryCollection': return geometry.geometries.flatMap(lines)
    default: return []
  }
}

function positions(geometry: Geometry | null): Position[] {
  if (!geometry) return []
  switch (geometry.type) {
    case 'Point': return [geometry.coordinates]
    case 'MultiPoint':
    case 'LineString': return geometry.coordinates
    case 'MultiLineString':
    case 'Polygon': return geometry.coordinates.flat()
    case 'MultiPolygon': return geometry.coordinates.flat(2)
    case 'GeometryCollection': return geometry.geometries.flatMap(positions)
  }
}

export interface GeoStats {
  features: number
  points: number
  lines: number
  polygons: number
  /** Total length of all lines in meters. */
  length: number
  /** [west, south, east, north] or undefined when there are no coordinates. */
  bounds?: [number, number, number, number]
}

export function geoStats(collection: FeatureCollection): GeoStats {
  const stats: GeoStats = { features: collection.features.length, points: 0, lines: 0, polygons: 0, length: 0 }
  let west = Infinity
  let south = Infinity
  let east = -Infinity
  let north = -Infinity
  const count = (geometry: Geometry | null) => {
    if (!geometry) return
    if (geometry.type === 'Point' || geometry.type === 'MultiPoint') stats.points++
    else if (geometry.type === 'LineString' || geometry.type === 'MultiLineString') stats.lines++
    else if (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') stats.polygons++
    else geometry.geometries.forEach(count)
  }
  for (const feature of collection.features) {
    count(feature.geometry)
    for (const line of lines(feature.geometry)) stats.length += lineLength(line)
    for (const [lng, lat] of positions(feature.geometry)) {
      west = Math.min(west, lng!)
      east = Math.max(east, lng!)
      south = Math.min(south, lat!)
      north = Math.max(north, lat!)
    }
  }
  if (west !== Infinity) stats.bounds = [west, south, east, north]
  return stats
}

function xml(value: unknown): string {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function featureName(feature: Feature): string | undefined {
  const name = feature.properties?.name
  return typeof name === 'string' || typeof name === 'number' ? String(name) : undefined
}

/** GPX 1.1: points become waypoints, lines become tracks. Polygons have no GPX equivalent and are written as tracks of their outer ring. */
export function toGpx(collection: FeatureCollection): string {
  const waypoints: string[] = []
  const tracks: string[] = []
  const point = (tag: string, p: Position, indent: string) => {
    const ele = p[2] !== undefined ? `<ele>${p[2]}</ele>` : ''
    return `${indent}<${tag} lat="${p[1]}" lon="${p[0]}">${ele}</${tag}>`
  }
  for (const feature of collection.features) {
    const name = featureName(feature)
    const nameTag = name ? `<name>${xml(name)}</name>` : ''
    const walk = (geometry: Geometry | null) => {
      if (!geometry) return
      switch (geometry.type) {
        case 'Point':
          waypoints.push(`  <wpt lat="${geometry.coordinates[1]}" lon="${geometry.coordinates[0]}">${geometry.coordinates[2] !== undefined ? `<ele>${geometry.coordinates[2]}</ele>` : ''}${nameTag}</wpt>`)
          break
        case 'MultiPoint':
          geometry.coordinates.forEach(c => walk({ type: 'Point', coordinates: c }))
          break
        case 'LineString':
        case 'MultiLineString':
        case 'Polygon':
        case 'MultiPolygon': {
          const segments = geometry.type === 'LineString'
            ? [geometry.coordinates]
            : geometry.type === 'MultiPolygon' ? geometry.coordinates.map(polygon => polygon[0]!) : geometry.type === 'Polygon' ? [geometry.coordinates[0]!] : geometry.coordinates
          const body = segments.map(segment => `    <trkseg>\n${segment.map(p => point('trkpt', p, '      ')).join('\n')}\n    </trkseg>`).join('\n')
          tracks.push(`  <trk>${nameTag ? `\n    ${nameTag}` : ''}\n${body}\n  </trk>`)
          break
        }
        case 'GeometryCollection':
          geometry.geometries.forEach(walk)
      }
    }
    walk(feature.geometry)
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="werkbank" xmlns="http://www.topografix.com/GPX/1/1">',
    ...waypoints,
    ...tracks,
    '</gpx>',
    ''
  ].join('\n')
}

function kmlCoordinates(list: Position[]): string {
  return list.map(p => p.join(',')).join(' ')
}

function kmlGeometry(geometry: Geometry): string {
  switch (geometry.type) {
    case 'Point': return `<Point><coordinates>${geometry.coordinates.join(',')}</coordinates></Point>`
    case 'LineString': return `<LineString><coordinates>${kmlCoordinates(geometry.coordinates)}</coordinates></LineString>`
    case 'Polygon': {
      const [outer, ...inner] = geometry.coordinates
      return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${kmlCoordinates(outer ?? [])}</coordinates></LinearRing></outerBoundaryIs>${inner.map(ring => `<innerBoundaryIs><LinearRing><coordinates>${kmlCoordinates(ring)}</coordinates></LinearRing></innerBoundaryIs>`).join('')}</Polygon>`
    }
    case 'MultiPoint': return `<MultiGeometry>${geometry.coordinates.map(c => kmlGeometry({ type: 'Point', coordinates: c })).join('')}</MultiGeometry>`
    case 'MultiLineString': return `<MultiGeometry>${geometry.coordinates.map(c => kmlGeometry({ type: 'LineString', coordinates: c })).join('')}</MultiGeometry>`
    case 'MultiPolygon': return `<MultiGeometry>${geometry.coordinates.map(c => kmlGeometry({ type: 'Polygon', coordinates: c })).join('')}</MultiGeometry>`
    case 'GeometryCollection': return `<MultiGeometry>${geometry.geometries.map(kmlGeometry).join('')}</MultiGeometry>`
  }
}

export function toKml(collection: FeatureCollection): string {
  const placemarks = collection.features
    .filter(feature => feature.geometry)
    .map((feature) => {
      const name = featureName(feature)
      return `    <Placemark>${name ? `<name>${xml(name)}</name>` : ''}${kmlGeometry(feature.geometry!)}</Placemark>`
    })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    ...placemarks,
    '  </Document>',
    '</kml>',
    ''
  ].join('\n')
}

export function serializeGeo(collection: FeatureCollection, format: GeoFormat): string {
  if (format === 'gpx') return toGpx(collection)
  if (format === 'kml') return toKml(collection)
  return JSON.stringify(collection, null, 2)
}
