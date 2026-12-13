/**
 * Coordinate reference systems with their PROJ definitions, kept locally so
 * no definition is ever fetched from epsg.io or similar services.
 * Definitions as published in the EPSG registry (epsg.io, PROJ 9).
 */
export interface CrsDefinition {
  code: string
  name: string
  /** Short description of where and for what it is used. */
  area: string
  kind: 'geographic' | 'projected'
  proj: string
  /** Area of use in WGS 84 degrees: west, south, east, north. */
  bounds: [number, number, number, number]
  /** Note shown when the transformation is only approximate. */
  accuracy?: string
}

const DHDN = '+ellps=bessel +towgs84=598.1,73.7,418.2,0.202,0.045,-2.455,6.7 +units=m +no_defs'
const DHDN_ACCURACY = 'Uses the 7-parameter DHDN → WGS 84 transformation for all of Germany. Expect deviations of up to a few metres; do not use for surveying.'

export const CRS_LIST: CrsDefinition[] = [
  {
    code: 'EPSG:4326',
    name: 'WGS 84',
    area: 'World, GPS (latitude/longitude)',
    kind: 'geographic',
    proj: '+proj=longlat +datum=WGS84 +no_defs',
    bounds: [-180, -90, 180, 90]
  },
  {
    code: 'EPSG:4258',
    name: 'ETRS89',
    area: 'Europe (latitude/longitude)',
    kind: 'geographic',
    proj: '+proj=longlat +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +no_defs',
    bounds: [-16.1, 32.88, 40.18, 84.73]
  },
  {
    code: 'EPSG:3857',
    name: 'WGS 84 / Pseudo-Mercator',
    area: 'Web maps (OpenStreetMap, Google Maps)',
    kind: 'projected',
    proj: '+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs',
    bounds: [-180, -85.06, 180, 85.06]
  },
  {
    code: 'EPSG:25832',
    name: 'ETRS89 / UTM zone 32N',
    area: 'Europe 6°E–12°E, official in most German states',
    kind: 'projected',
    proj: '+proj=utm +zone=32 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
    bounds: [6, 38.76, 12, 84.33]
  },
  {
    code: 'EPSG:25833',
    name: 'ETRS89 / UTM zone 33N',
    area: 'Europe 12°E–18°E, eastern German states',
    kind: 'projected',
    proj: '+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs',
    bounds: [12, 46.4, 18, 84.42]
  },
  {
    code: 'EPSG:32632',
    name: 'WGS 84 / UTM zone 32N',
    area: 'World 6°E–12°E, northern hemisphere',
    kind: 'projected',
    proj: '+proj=utm +zone=32 +datum=WGS84 +units=m +no_defs',
    bounds: [6, 0, 12, 84]
  },
  {
    code: 'EPSG:32633',
    name: 'WGS 84 / UTM zone 33N',
    area: 'World 12°E–18°E, northern hemisphere',
    kind: 'projected',
    proj: '+proj=utm +zone=33 +datum=WGS84 +units=m +no_defs',
    bounds: [12, 0, 18, 84]
  },
  ...([[31466, 2, 6, 5.87, 7.5], [31467, 3, 9, 7.5, 10.5], [31468, 4, 12, 10.5, 13.5], [31469, 5, 15, 13.5, 15.04]] as const)
    .map(([code, zone, meridian, west, east]): CrsDefinition => ({
      code: `EPSG:${code}`,
      name: `DHDN / 3-degree Gauss-Krüger zone ${zone}`,
      area: `Germany ${west}°E–${east}°E (former official system)`,
      kind: 'projected',
      proj: `+proj=tmerc +lat_0=0 +lon_0=${meridian} +k=1 +x_0=${zone}500000 +y_0=0 ${DHDN}`,
      bounds: [west, 47.27, east, 55.09],
      accuracy: DHDN_ACCURACY
    }))
]

export function findCrs(code: string): CrsDefinition {
  const crs = CRS_LIST.find(c => c.code === code)
  if (!crs) throw new Error(`Unknown coordinate reference system “${code}”.`)
  return crs
}

/** Labels of the two input values in the order they are entered. */
export function axisLabels(crs: CrsDefinition, longitudeFirst = false): [string, string] {
  if (crs.kind === 'geographic') return longitudeFirst ? ['Longitude', 'Latitude'] : ['Latitude', 'Longitude']
  return crs.code === 'EPSG:3857' ? ['X (easting)', 'Y (northing)'] : ['Easting (Rechtswert)', 'Northing (Hochwert)']
}
