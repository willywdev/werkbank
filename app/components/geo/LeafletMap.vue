<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import type { CircleMarker, Map as LeafletMap } from 'leaflet'
import { normalizeLongitude, type LatLng } from '~/utils/coordinates'
import { OSM_TILE_OPTIONS, OSM_TILE_URL } from '~/utils/osm'

const props = withDefaults(defineProps<{
  marker?: LatLng
  center?: LatLng
  zoom?: number
}>(), {
  marker: undefined,
  center: () => ({ lat: 48, lng: 10 }),
  zoom: 4
})

const emit = defineEmits<{
  pick: [point: LatLng]
  cursor: [point: LatLng | undefined]
}>()

const container = ref<HTMLElement>()
let map: LeafletMap | undefined
let markerLayer: CircleMarker | undefined
let leaflet: typeof import('leaflet') | undefined

// Leaflet needs `window`, so it is loaded only in the browser and only on the map pages.
onMounted(async () => {
  leaflet = await import('leaflet')
  if (!container.value) return
  map = leaflet.map(container.value, { worldCopyJump: true }).setView(props.center, props.zoom)
  leaflet.tileLayer(OSM_TILE_URL, OSM_TILE_OPTIONS).addTo(map)
  map.on('click', event => emit('pick', { lat: event.latlng.lat, lng: normalizeLongitude(event.latlng.lng) }))
  map.on('mousemove', event => emit('cursor', { lat: event.latlng.lat, lng: normalizeLongitude(event.latlng.lng) }))
  map.on('mouseout', () => emit('cursor', undefined))
  updateMarker(props.marker)
})

onBeforeUnmount(() => {
  map?.remove()
  map = undefined
})

function updateMarker(point: LatLng | undefined) {
  if (!map || !leaflet) return
  if (!point) {
    markerLayer?.remove()
    markerLayer = undefined
    return
  }
  if (markerLayer) {
    markerLayer.setLatLng(point)
  } else {
    // A vector marker needs no image files, so nothing else has to be loaded.
    markerLayer = leaflet.circleMarker(point, { radius: 8, color: '#047857', weight: 3, fillColor: '#10b981', fillOpacity: 0.5 }).addTo(map)
  }
}

watch(() => props.marker, updateMarker)

function flyTo(point: LatLng, zoom?: number) {
  map?.flyTo(point, zoom ?? Math.max(map.getZoom(), 12))
}

function getCenter(): LatLng | undefined {
  if (!map) return undefined
  const center = map.getCenter()
  return { lat: center.lat, lng: normalizeLongitude(center.lng) }
}

defineExpose({ flyTo, getCenter })
</script>

<template>
  <div
    ref="container"
    class="isolate h-96 w-full overflow-hidden rounded-lg ring ring-default lg:h-[32rem]"
    role="application"
    aria-label="Map. Click to pick a location; use the arrow keys to pan and plus or minus to zoom."
  />
</template>
