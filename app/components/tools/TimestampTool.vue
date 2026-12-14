<script setup lang="ts">
import {
  formatIsoInZone, formatOffset, parseDateInput, parseTimestamp, relativeTime, timeZoneOffset, toTimestamps,
  zonedParts, type TimestampUnit
} from '~/utils/timestamp'

const timeZones = ['UTC', ...Intl.supportedValuesOf('timeZone').filter(zone => zone !== 'UTC')]
const zone = ref('UTC')

const unitItems: { label: string, value: TimestampUnit | 'auto' }[] = [
  { label: 'Detect automatically', value: 'auto' },
  { label: 'Seconds', value: 'seconds' },
  { label: 'Milliseconds', value: 'milliseconds' },
  { label: 'Microseconds', value: 'microseconds' },
  { label: 'Nanoseconds', value: 'nanoseconds' }
]
const timestampInput = ref('')
const unit = ref<TimestampUnit | 'auto'>('auto')
const dateInput = ref('')

// Everything that depends on the current time or the visitor's time zone is set in the browser only.
const now = ref<Date>()
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  const current = new Date()
  now.value = current
  zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  timestampInput.value = String(Math.floor(current.getTime() / 1000))
  dateInput.value = formatIsoInZone(current, zone.value).slice(0, 19).replace('T', ' ')
  timer = setInterval(() => {
    now.value = new Date()
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))

const nowSeconds = computed(() => (now.value ? Math.floor(now.value.getTime() / 1000) : undefined))

function useNow() {
  const current = new Date()
  timestampInput.value = String(Math.floor(current.getTime() / 1000))
  unit.value = 'auto'
}

function describe(date: Date) {
  const offset = timeZoneOffset(date, zone.value)
  const p = zonedParts(date, zone.value)
  const readable = new Intl.DateTimeFormat('en', {
    dateStyle: 'full', timeStyle: 'long', timeZone: zone.value
  }).format(date)
  return [
    { label: `In ${zone.value}`, value: readable },
    { label: 'ISO 8601 (zone)', value: formatIsoInZone(date, zone.value) },
    { label: 'ISO 8601 (UTC)', value: date.toISOString() },
    { label: 'RFC 7231 (HTTP)', value: date.toUTCString() },
    { label: 'UTC offset', value: `UTC${formatOffset(offset)}` },
    { label: 'Day of year', value: String(dayOfYear(p.year, p.month, p.day)) },
    ...(now.value ? [{ label: 'Relative', value: relativeTime(date, now.value) }] : [])
  ]
}

function dayOfYear(year: number, month: number, day: number): number {
  const start = new Date(0)
  start.setUTCFullYear(year, 0, 1)
  const current = new Date(0)
  current.setUTCFullYear(year, month - 1, day)
  return Math.round((current.getTime() - start.getTime()) / 86_400_000) + 1
}

const fromTimestamp = computed(() => {
  if (timestampInput.value.trim() === '') return undefined
  try {
    const parsed = parseTimestamp(timestampInput.value, unit.value)
    return { unit: parsed.unit, rows: describe(parsed.date) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const fromDate = computed(() => {
  if (dateInput.value.trim() === '') return undefined
  try {
    const date = parseDateInput(dateInput.value, zone.value)
    const values = toTimestamps(date)
    return {
      iso: date.toISOString(),
      rows: [
        { label: 'Seconds', value: values.seconds },
        { label: 'Milliseconds', value: values.milliseconds },
        { label: 'Microseconds', value: values.microseconds },
        { label: 'Nanoseconds', value: values.nanoseconds }
      ]
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UCard variant="subtle">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-sm text-muted">
            Current Unix timestamp
          </p>
          <p class="font-mono text-3xl font-semibold tabular-nums">
            {{ nowSeconds ?? '–' }}
          </p>
        </div>
        <UFormField
          label="Time zone"
          class="w-full sm:w-72"
        >
          <USelectMenu
            v-model="zone"
            :items="timeZones"
            virtualize
            class="w-full"
          />
        </UFormField>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Timestamp → date
        </h2>
      </template>
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <UFormField
            label="Unix timestamp"
            class="min-w-0 flex-1"
          >
            <UInput
              v-model="timestampInput"
              inputmode="numeric"
              class="w-full font-mono"
              spellcheck="false"
            />
          </UFormField>
          <UFormField label="Unit">
            <USelect
              v-model="unit"
              :items="unitItems"
              class="w-52"
            />
          </UFormField>
          <UButton
            icon="i-pixelarticons-clock"
            label="Now"
            color="neutral"
            variant="outline"
            @click="useNow"
          />
        </div>
        <UAlert
          v-if="fromTimestamp && 'error' in fromTimestamp"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          :title="fromTimestamp.error"
        />
        <template v-else-if="fromTimestamp">
          <p
            v-if="unit === 'auto'"
            class="text-sm text-muted"
          >
            Read as {{ fromTimestamp.unit }}.
          </p>
          <dl class="divide-y divide-default">
            <div
              v-for="row in fromTimestamp.rows"
              :key="row.label"
              class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
            >
              <dt class="w-40 text-sm text-muted">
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
        </template>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Date → timestamp
        </h2>
      </template>
      <div class="space-y-4">
        <UFormField
          label="Date and time"
          :help="`YYYY-MM-DD HH:mm:ss, read in ${zone} unless you add Z or an offset like +02:00.`"
        >
          <UInput
            v-model="dateInput"
            class="w-full font-mono"
            spellcheck="false"
            placeholder="2024-01-31 14:30:00"
          />
        </UFormField>
        <UAlert
          v-if="fromDate && 'error' in fromDate"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          :title="fromDate.error"
        />
        <template v-else-if="fromDate">
          <p class="text-sm text-muted">
            {{ fromDate.iso }}
          </p>
          <dl class="divide-y divide-default">
            <div
              v-for="row in fromDate.rows"
              :key="row.label"
              class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
            >
              <dt class="w-40 text-sm text-muted">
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
        </template>
      </div>
    </UCard>
  </div>
</template>
