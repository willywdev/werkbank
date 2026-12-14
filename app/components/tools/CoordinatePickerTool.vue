<script setup lang="ts">
import { formatDecimal, formatPoint, parseCoordinates, type LatLng } from '~/utils/coordinates'

const mapRef = ref<{ flyTo: (point: LatLng, zoom?: number) => void, getCenter: () => LatLng | undefined }>()
const point = ref<LatLng>()
const cursor = ref<LatLng>()
const input = ref('')
const inputError = ref('')
watch(input, () => (inputError.value = ''))

function pick(next: LatLng) {
  point.value = next
  inputError.value = ''
}

function goTo() {
  try {
    const parsed = parseCoordinates(input.value)
    inputError.value = ''
    point.value = parsed
    mapRef.value?.flyTo(parsed)
  } catch (e) {
    inputError.value = e instanceof Error ? e.message : String(e)
  }
}

function useCenter() {
  const center = mapRef.value?.getCenter()
  if (center) pick(center)
}

const rows = computed(() => {
  if (!point.value) return []
  const formats = formatPoint(point.value)
  return [
    { label: 'Decimal degrees', value: formats.decimal },
    { label: 'Degrees, minutes, seconds', value: formats.dms },
    { label: 'Degrees, decimal minutes', value: formats.ddm },
    { label: 'Latitude', value: point.value.lat.toFixed(6) },
    { label: 'Longitude', value: point.value.lng.toFixed(6) }
  ]
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <form
        class="flex flex-wrap items-start gap-3"
        @submit.prevent="goTo"
      >
        <UFormField
          label="Go to coordinates"
          help="Decimal degrees, DMS or degrees with decimal minutes, latitude first."
          :error="inputError || undefined"
          class="min-w-0 flex-1"
        >
          <UInput
            v-model="input"
            class="w-full font-mono"
            placeholder="52.5200, 13.4050"
            spellcheck="false"
          />
        </UFormField>
        <UButton
          type="submit"
          icon="i-pixelarticons-map-pin"
          label="Show on map"
          class="mt-6"
        />
      </form>
    </UCard>

    <div class="space-y-2">
      <ClientOnly>
        <GeoLeafletMap
          ref="mapRef"
          :marker="point"
          @pick="pick"
          @cursor="cursor = $event"
        />
        <template #fallback>
          <USkeleton class="h-96 w-full rounded-lg lg:h-[32rem]" />
        </template>
      </ClientOnly>
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span class="font-mono">{{ cursor ? `Cursor: ${formatDecimal(cursor, 5)}` : 'Click on the map to pick a location.' }}</span>
        <UButton
          icon="i-pixelarticons-target"
          label="Pick the map centre"
          color="neutral"
          variant="ghost"
          size="sm"
          @click="useCenter"
        />
      </div>
    </div>

    <UCard v-if="point">
      <template #header>
        <h2 class="font-semibold">
          Selected location (WGS 84)
        </h2>
      </template>
      <dl class="divide-y divide-default">
        <div
          v-for="row in rows"
          :key="row.label"
          class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
        >
          <dt class="w-52 text-sm text-muted">
            {{ row.label }}
          </dt>
          <dd class="min-w-0 flex-1 break-all font-mono text-sm">
            {{ row.value }}
          </dd>
          <CopyButton
            :value="row.value"
            :label="`Copy ${row.label}`"
            icon-only
          />
        </div>
      </dl>
    </UCard>
  </div>
</template>
