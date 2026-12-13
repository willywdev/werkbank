/**
 * OpenStreetMap standard tiles. The tile usage policy requires visible
 * attribution and a Referer header, which the page-wide no-referrer policy
 * would suppress; the tile layer therefore sends just the origin.
 * https://operations.osmfoundation.org/policies/tiles/
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

export const OSM_TILE_OPTIONS = {
  maxZoom: 19,
  attribution: OSM_ATTRIBUTION,
  referrerPolicy: 'strict-origin'
} as const
