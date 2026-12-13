import { describe, expect, it } from 'vitest'
import { TILE_ORIGIN, buildPolicy } from '../modules/csp/policy'
import { OSM_TILE_OPTIONS, OSM_TILE_URL } from '../app/utils/osm'

describe('OpenStreetMap tiles', () => {
  it('load from the only external origin the CSP allows for images', () => {
    expect(new URL(OSM_TILE_URL.replace(/\{\w\}/g, '0')).origin).toBe(TILE_ORIGIN)
    expect(buildPolicy([])).toMatch(new RegExp(`img-src [^;]*${TILE_ORIGIN.replace(/\./g, '\\.')}`))
  })

  it('follow the tile usage policy', () => {
    expect(OSM_TILE_OPTIONS.attribution).toContain('https://www.openstreetmap.org/copyright')
    // A Referer is required, but only the origin is sent.
    expect(OSM_TILE_OPTIONS.referrerPolicy).toBe('strict-origin')
    expect(OSM_TILE_OPTIONS.maxZoom).toBeLessThanOrEqual(19)
  })
})
