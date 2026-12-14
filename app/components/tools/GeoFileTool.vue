<script setup lang="ts">
import type { FeatureCollection } from 'geojson'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { detectGeoFormat, GEO_MAX_BYTES, geoStats, parseGeoFile, serializeGeo, type GeoFormat } from '~/utils/geofile'

// Files are read in memory only and never uploaded. Only the map tiles come from OpenStreetMap.
const file = ref<File | null>(null)
const collection = shallowRef<FeatureCollection>()
const error = ref('')

watch(file, async (value) => {
  collection.value = undefined
  error.value = ''
  if (!value) return
  try {
    if (value.size > GEO_MAX_BYTES) throw new Error(`The file is ${formatBytes(value.size)}; the limit is ${formatBytes(GEO_MAX_BYTES)}.`)
    const text = await value.text()
    const format = detectGeoFormat(value.name, text)
    if (!format) throw new Error('This is not a GPX, KML or GeoJSON file.')
    collection.value = await parseGeoFile(text, format)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  }
})

const stats = computed(() => collection.value ? geoStats(collection.value) : undefined)

function formatLength(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`
}

const FORMATS: { id: GeoFormat, label: string, mime: string }[] = [
  { id: 'geojson', label: 'GeoJSON', mime: 'application/geo+json' },
  { id: 'gpx', label: 'GPX', mime: 'application/gpx+xml' },
  { id: 'kml', label: 'KML', mime: 'application/vnd.google-earth.kml+xml' }
]

function download(format: GeoFormat) {
  const info = FORMATS.find(f => f.id === format)!
  const base = (file.value?.name ?? 'data').replace(/\.[^.]+$/, '')
  downloadBlob(new Blob([serializeGeo(collection.value!, format)], { type: info.mime }), `${base}.${format}`)
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFormField
        label="File"
        :help="`GPX, KML or GeoJSON, up to ${formatBytes(GEO_MAX_BYTES)}.`"
      >
        <UFileUpload
          v-model="file"
          accept=".gpx,.kml,.geojson,.json,application/geo+json,application/gpx+xml"
          label="Drop a GPX, KML or GeoJSON file here"
          description="or click to choose one"
          :file-image="false"
          class="w-full"
        />
      </UFormField>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot read the file"
      :description="error"
    />

    <ClientOnly>
      <GeoLeafletMap :geojson="collection" />
    </ClientOnly>

    <UCard v-if="stats">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            {{ stats.features }} feature{{ stats.features === 1 ? '' : 's' }}
          </h2>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="f in FORMATS"
              :key="f.id"
              icon="i-pixelarticons-download"
              :label="f.label"
              color="neutral"
              variant="outline"
              @click="download(f.id)"
            />
          </div>
        </div>
      </template>
      <dl class="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
        <div>
          <dt class="text-muted">
            Points
          </dt>
          <dd class="text-lg tabular-nums">
            {{ stats.points }}
          </dd>
        </div>
        <div>
          <dt class="text-muted">
            Lines
          </dt>
          <dd class="text-lg tabular-nums">
            {{ stats.lines }}
          </dd>
        </div>
        <div>
          <dt class="text-muted">
            Polygons
          </dt>
          <dd class="text-lg tabular-nums">
            {{ stats.polygons }}
          </dd>
        </div>
        <div>
          <dt class="text-muted">
            Line length
          </dt>
          <dd class="text-lg tabular-nums">
            {{ formatLength(stats.length) }}
          </dd>
        </div>
      </dl>
      <p
        v-if="stats.bounds"
        class="mt-3 font-mono text-xs text-dimmed"
      >
        Bounds (W, S, E, N): {{ stats.bounds.map(v => v.toFixed(5)).join(', ') }}
      </p>
      <p class="mt-3 text-sm text-dimmed">
        GPX has no polygons, so they are written as tracks of their outer ring. Styles and extended data are not converted.
      </p>
    </UCard>
  </div>
</template>
