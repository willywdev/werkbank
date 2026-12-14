<script setup lang="ts">
import { formatIsoDate, parseIsoDate, type CivilDate } from '~/utils/date'
import { formatOffset, timeZoneOffset, zonedParts } from '~/utils/timestamp'
import { allTimeZones, hoursOfDay, isWorkingHour, zoneHour, zoneLabel } from '~/utils/timezones'

const zones = allTimeZones()

// Starts with the browser's zone; the list is kept only while the page is open.
const reference = ref('UTC')
const others = ref<string[]>(['America/New_York', 'Europe/London', 'Asia/Tokyo'])
const dateText = ref('')
const workStart = ref(9)
const workEnd = ref(17)
const selected = ref<number>()

onMounted(() => {
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone
  reference.value = zones.includes(local) ? local : 'UTC'
  if (reference.value === 'Europe/London') others.value = ['America/New_York', 'Europe/Berlin', 'Asia/Tokyo']
  const p = zonedParts(new Date(), reference.value)
  dateText.value = formatIsoDate({ year: p.year, month: p.month, day: p.day })
  selected.value = p.hour
})

const date = computed<CivilDate | undefined>(() => {
  try {
    return dateText.value ? parseIsoDate(dateText.value) : undefined
  } catch {
    return undefined
  }
})

const allZones = computed(() => [reference.value, ...others.value.filter(z => z !== reference.value)])
const hours = computed(() => date.value ? hoursOfDay(date.value, reference.value) : [])

const rows = computed(() => allZones.value.map(zone => ({
  zone,
  offset: hours.value[0] ? formatOffset(timeZoneOffset(hours.value[0], zone)) : '',
  hours: hours.value.map(instant => zoneHour(instant, zone, date.value!))
})))

/** Columns where every zone is inside working hours. */
const overlap = computed(() => hours.value.map((_, i) => rows.value.every(row => isWorkingHour(row.hours[i]!, workStart.value, workEnd.value))))

const newZone = ref<string>()
watch(newZone, (zone) => {
  if (zone && !allZones.value.includes(zone)) others.value.push(zone)
  newZone.value = undefined
})

function removeZone(zone: string) {
  others.value = others.value.filter(z => z !== zone)
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

const summary = computed(() => {
  const index = selected.value
  if (index === undefined || !hours.value[index]) return []
  return rows.value.map((row) => {
    const h = row.hours[index]!
    const day = h.dayShift === 0 ? '' : h.dayShift > 0 ? ' (next day)' : ' (previous day)'
    return `${zoneLabel(row.zone)}: ${pad(h.hour)}:${pad(h.minute)}${day}`
  })
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="flex flex-wrap items-end gap-4">
        <UFormField label="Your time zone">
          <USelectMenu
            v-model="reference"
            :items="zones"
            class="w-64"
          />
        </UFormField>
        <UFormField label="Date">
          <UInput
            v-model="dateText"
            type="date"
            class="w-44"
          />
        </UFormField>
        <UFormField label="Add a time zone">
          <USelectMenu
            v-model="newZone"
            :items="zones"
            placeholder="Search, e.g. Sydney"
            class="w-64"
          />
        </UFormField>
        <UFormField label="Working hours">
          <div class="flex items-center gap-2">
            <UInputNumber
              v-model="workStart"
              :min="0"
              :max="23"
              class="w-24"
              aria-label="Start of working hours"
            />
            <span class="text-muted">to</span>
            <UInputNumber
              v-model="workEnd"
              :min="1"
              :max="24"
              class="w-24"
              aria-label="End of working hours"
            />
          </div>
        </UFormField>
      </div>
    </UCard>

    <UCard
      v-if="hours.length"
      :ui="{ body: 'p-0 sm:p-0' }"
    >
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-center font-mono text-xs">
          <tbody>
            <tr
              v-for="(row, r) in rows"
              :key="row.zone"
              class="border-b border-default last:border-b-0"
            >
              <th
                scope="row"
                class="sticky left-0 z-10 min-w-40 bg-default px-3 py-2 text-left font-sans text-sm font-medium"
              >
                <div class="flex items-center justify-between gap-2">
                  <span>
                    {{ zoneLabel(row.zone) }}
                    <span class="block text-xs font-normal text-dimmed">UTC{{ row.offset }}</span>
                  </span>
                  <UButton
                    v-if="r > 0"
                    icon="i-pixelarticons-close"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    :aria-label="`Remove ${row.zone}`"
                    @click="removeZone(row.zone)"
                  />
                </div>
              </th>
              <td
                v-for="(h, i) in row.hours"
                :key="i"
                class="min-w-10 cursor-pointer px-1 py-2 tabular-nums"
                :class="[
                  isWorkingHour(h, workStart, workEnd) ? 'bg-primary/15 text-highlighted' : 'text-dimmed',
                  overlap[i] ? 'bg-success/25' : '',
                  selected === i ? 'outline-2 -outline-offset-2 outline-primary' : ''
                ]"
                @click="selected = i"
              >
                {{ pad(h.hour) }}<span
                  v-if="h.minute"
                  class="text-[10px]"
                >:{{ pad(h.minute) }}</span>
                <span
                  v-if="h.dayShift"
                  class="block text-[10px] text-muted"
                >{{ h.dayShift > 0 ? '+1' : '−1' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <p class="text-sm text-dimmed">
      Shaded cells are working hours, green columns work for everyone. Click a column to pick a time.
    </p>

    <UCard v-if="summary.length">
      <template #header>
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Selected time
          </h2>
          <CopyButton :value="summary.join('\n')" />
        </div>
      </template>
      <ul class="space-y-1 text-sm">
        <li
          v-for="line in summary"
          :key="line"
        >
          {{ line }}
        </li>
      </ul>
    </UCard>
  </div>
</template>
