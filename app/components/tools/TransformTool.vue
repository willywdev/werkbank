<script setup lang="ts">
import { CRS_LIST, axisLabels, findCrs } from '~/utils/crs'
import type { LatLng } from '~/utils/coordinates'
import { downloadBlob } from '~/utils/download'
import { formatNumber, parseNumber } from '~/utils/units'

// proj4 is loaded in the browser only, when this tool is opened.
const projection = shallowRef<typeof import('~/utils/projection')>()
onMounted(async () => {
  projection.value = await import('~/utils/projection')
})

const crsItems = CRS_LIST.map(crs => ({ label: `${crs.code} · ${crs.name}`, description: crs.area, value: crs.code }))
const sourceCode = ref('EPSG:4326')
const targetCode = ref('EPSG:25833')
const longitudeFirst = ref(false)
const source = computed(() => findCrs(sourceCode.value))
const target = computed(() => findCrs(targetCode.value))
const sourceLabels = computed(() => axisLabels(source.value, longitudeFirst.value))
const targetLabels = computed(() => axisLabels(target.value, longitudeFirst.value))
const anyGeographic = computed(() => source.value.kind === 'geographic' || target.value.kind === 'geographic')

const mode = ref<'single' | 'batch'>('single')
const modeItems = [
  { label: 'Single point', icon: 'i-pixelarticons-map-pin', value: 'single' },
  { label: 'Batch (CSV)', icon: 'i-pixelarticons-table', value: 'batch' }
]

const first = ref('52.516275')
const second = ref('13.377704')

function swap() {
  const result = single.value
  ;[sourceCode.value, targetCode.value] = [targetCode.value, sourceCode.value]
  if (result && 'pair' in result) {
    first.value = result.formatted[0]
    second.value = result.formatted[1]
  }
}

const single = computed(() => {
  const module = projection.value
  if (!module || first.value.trim() === '' || second.value.trim() === '') return undefined
  try {
    const result = module.transform([parseNumber(first.value), parseNumber(second.value)], sourceCode.value, targetCode.value, { longitudeFirst: longitudeFirst.value })
    const formatted = result.pair.map(value => module.formatValue(value, target.value)) as [string, string]
    return { ...result, formatted }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const marker = computed<LatLng | undefined>(() => (single.value && 'wgs84' in single.value ? single.value.wgs84 : undefined))
const mapRef = ref<{ flyTo: (point: LatLng, zoom?: number) => void }>()

function pickOnMap(point: LatLng) {
  const module = projection.value
  if (!module) return
  try {
    const { pair } = module.transform([point.lat, point.lng], 'EPSG:4326', sourceCode.value)
    const values = source.value.kind === 'geographic' && longitudeFirst.value ? [pair[1], pair[0]] : pair
    first.value = module.formatValue(values[0]!, source.value)
    second.value = module.formatValue(values[1]!, source.value)
  } catch {
    // Clicks outside the valid range of the source system are ignored.
  }
}

function showOnMap() {
  if (marker.value) mapRef.value?.flyTo(marker.value)
}

const batchInput = ref('')
const batch = computed(() => {
  const module = projection.value
  if (!module || batchInput.value.trim() === '') return undefined
  try {
    return module.transformBatch(batchInput.value, sourceCode.value, targetCode.value, { longitudeFirst: longitudeFirst.value })
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
const batchErrors = computed(() => (batch.value && 'lines' in batch.value ? batch.value.lines.filter(line => line.error) : []))

function downloadCsv() {
  if (!batch.value || !('csv' in batch.value)) return
  const name = `${targetCode.value.replace(':', '-').toLowerCase()}.csv`
  downloadBlob(new Blob([`${batch.value.csv}\n`], { type: 'text/csv;charset=utf-8' }), name)
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <div class="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr]">
          <UFormField label="From">
            <USelectMenu
              v-model="sourceCode"
              :items="crsItems"
              value-key="value"
              class="w-full"
            />
          </UFormField>
          <UButton
            icon="i-pixelarticons-sort-horizontal"
            color="neutral"
            variant="outline"
            aria-label="Swap source and target system"
            class="justify-self-center"
            @click="swap"
          />
          <UFormField label="To">
            <USelectMenu
              v-model="targetCode"
              :items="crsItems"
              value-key="value"
              class="w-full"
            />
          </UFormField>
        </div>
        <USwitch
          v-if="anyGeographic"
          v-model="longitudeFirst"
          label="Geographic coordinates in longitude, latitude order"
        />
        <UTabs
          v-model="mode"
          :items="modeItems"
          :content="false"
          class="w-full"
        />
      </div>
    </UCard>

    <template v-if="mode === 'single'">
      <div class="grid gap-6 lg:grid-cols-2">
        <UCard>
          <template #header>
            <h2 class="font-semibold">
              {{ source.code }} · {{ source.name }}
            </h2>
          </template>
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField :label="sourceLabels[0]">
              <UInput
                v-model="first"
                inputmode="decimal"
                class="w-full font-mono"
                spellcheck="false"
              />
            </UFormField>
            <UFormField :label="sourceLabels[1]">
              <UInput
                v-model="second"
                inputmode="decimal"
                class="w-full font-mono"
                spellcheck="false"
              />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="font-semibold">
              {{ target.code }} · {{ target.name }}
            </h2>
          </template>
          <USkeleton
            v-if="!single && !projection"
            class="h-16 w-full"
          />
          <UAlert
            v-else-if="single && 'error' in single"
            color="error"
            variant="subtle"
            icon="i-pixelarticons-alert"
            :title="single.error"
          />
          <div
            v-else-if="single"
            class="space-y-3"
          >
            <dl class="grid gap-3 sm:grid-cols-2">
              <div
                v-for="(label, index) in targetLabels"
                :key="label"
              >
                <dt class="text-sm text-muted">
                  {{ label }}
                </dt>
                <dd class="flex items-center gap-1 font-mono text-lg font-semibold">
                  <span class="break-all">{{ single.formatted[index] }}</span>
                  <CopyButton
                    :value="single.formatted[index]!"
                    :label="`Copy ${label}`"
                    icon-only
                  />
                </dd>
              </div>
            </dl>
            <CopyButton
              :value="single.formatted.join(', ')"
              label="Copy both"
            />
          </div>
        </UCard>
      </div>

      <template v-if="single && 'warnings' in single">
        <UAlert
          v-for="warning in single.warnings"
          :key="warning"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-warning-box"
          :description="warning"
        />
      </template>
      <UAlert
        v-for="crs in [source, target].filter((c, i, all) => c.accuracy && all.indexOf(c) === i)"
        :key="crs.code"
        color="info"
        variant="subtle"
        icon="i-pixelarticons-info-box"
        :title="`${crs.code}: approximate datum transformation`"
        :description="crs.accuracy"
      />

      <div class="space-y-2">
        <ClientOnly>
          <GeoLeafletMap
            ref="mapRef"
            :marker="marker"
            :center="marker"
            :zoom="marker ? 12 : 4"
            @pick="pickOnMap"
          />
          <template #fallback>
            <USkeleton class="h-96 w-full rounded-lg lg:h-[32rem]" />
          </template>
        </ClientOnly>
        <div class="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            Click on the map to fill in the source coordinates.
            <template v-if="marker">WGS 84: <span class="font-mono">{{ formatNumber(Number(marker.lat.toFixed(6))) }}, {{ formatNumber(Number(marker.lng.toFixed(6))) }}</span></template>
          </span>
          <UButton
            icon="i-pixelarticons-gps"
            label="Centre on point"
            color="neutral"
            variant="ghost"
            size="sm"
            :disabled="!marker"
            @click="showOnMap"
          />
        </div>
      </div>
    </template>

    <template v-else>
      <div class="grid gap-6 lg:grid-cols-2">
        <UCard>
          <UFormField
            :label="`Input in ${source.code}`"
            :help="`One point per line: ${sourceLabels.join(', ')}. Separate values with a comma, semicolon or tab; with ; or tab a decimal comma works too. A first line without numbers is treated as header.`"
          >
            <UTextarea
              v-model="batchInput"
              :rows="12"
              class="w-full font-mono"
              spellcheck="false"
              placeholder="52.516275, 13.377704&#10;48.137154, 11.576124"
            />
          </UFormField>
        </UCard>
        <UCard>
          <div class="space-y-3">
            <UAlert
              v-if="batch && 'error' in batch"
              color="error"
              variant="subtle"
              icon="i-pixelarticons-alert"
              :title="batch.error"
            />
            <template v-else-if="batch">
              <UFormField :label="`Output in ${target.code} (${targetLabels.join(', ')})`">
                <UTextarea
                  :model-value="batch.csv"
                  :rows="12"
                  readonly
                  class="w-full font-mono"
                />
              </UFormField>
              <div class="flex flex-wrap items-center gap-2">
                <CopyButton
                  :value="batch.csv"
                  label="Copy all"
                />
                <UButton
                  icon="i-pixelarticons-download"
                  label="Download CSV"
                  color="neutral"
                  variant="outline"
                  @click="downloadCsv"
                />
                <UBadge
                  color="success"
                  variant="subtle"
                  :label="`${batch.converted} converted`"
                />
                <UBadge
                  v-if="batch.failed"
                  color="error"
                  variant="subtle"
                  :label="`${batch.failed} failed`"
                />
              </div>
            </template>
            <p
              v-else
              class="text-sm text-muted"
            >
              The converted coordinates appear here.
            </p>
          </div>
        </UCard>
      </div>
      <UAlert
        v-if="batchErrors.length"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-alert"
        title="Some lines could not be converted"
      >
        <template #description>
          <ul class="space-y-1">
            <li
              v-for="line in batchErrors.slice(0, 20)"
              :key="line.line"
            >
              Line {{ line.line }}: {{ line.error }}
            </li>
            <li v-if="batchErrors.length > 20">
              … and {{ batchErrors.length - 20 }} more.
            </li>
          </ul>
        </template>
      </UAlert>
    </template>
  </div>
</template>
