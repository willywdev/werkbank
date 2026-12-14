<script setup lang="ts">
import {
  addDuration, dayOfYear, diffDates, formatIsoDate, isoWeek, isoWeekRange, parseIsoDate, weekdayName, weeksInIsoYear,
  type CivilDate
} from '~/utils/date'

const startInput = ref('')
const endInput = ref('')
const includeEndDate = ref(false)

const baseInput = ref('')
const direction = ref<1 | -1>(1)
const amount = reactive({ years: 0, months: 0, weeks: 0, days: 30 })

const weekYear = ref(2026)
const weekNumber = ref(1)

// “Today” depends on the visitor's clock, so defaults are set in the browser.
onMounted(() => {
  const now = new Date()
  const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
  startInput.value = formatIsoDate(today)
  endInput.value = formatIsoDate({ year: today.year, month: 12, day: 31 })
  baseInput.value = formatIsoDate(today)
  const week = isoWeek(today)
  weekYear.value = week.year
  weekNumber.value = week.week
})

function describeDate(date: CivilDate): string {
  const week = isoWeek(date)
  return `${weekdayName(date)}, week ${week.week} of ${week.year}, day ${dayOfYear(date)} of the year`
}

function plural(value: number, unit: string): string {
  return `${value.toLocaleString('en')} ${unit}${value === 1 ? '' : 's'}`
}

function attempt<T>(run: () => T): T | { error: string } | undefined {
  try {
    return run()
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

const difference = computed(() => {
  if (!startInput.value || !endInput.value) return undefined
  return attempt(() => {
    const diff = diffDates(parseIsoDate(startInput.value), parseIsoDate(endInput.value), includeEndDate.value)
    const parts = [
      diff.years && plural(diff.years, 'year'),
      diff.months && plural(diff.months, 'month'),
      (diff.monthDays || (!diff.years && !diff.months)) && plural(diff.monthDays, 'day')
    ].filter(Boolean)
    return {
      negative: diff.negative,
      tiles: [
        { label: 'Days', value: diff.days.toLocaleString('en') },
        { label: 'Weeks', value: diff.remainingDays ? `${diff.weeks.toLocaleString('en')} + ${plural(diff.remainingDays, 'day')}` : diff.weeks.toLocaleString('en') },
        { label: 'Calendar', value: parts.join(', ') },
        { label: 'Weekdays (Mon–Fri)', value: diff.weekdays.toLocaleString('en') },
        { label: 'Weekend days', value: diff.weekendDays.toLocaleString('en') },
        { label: 'Full months', value: diff.totalMonths.toLocaleString('en') }
      ]
    }
  })
})

const added = computed(() => {
  if (!baseInput.value) return undefined
  return attempt(() => {
    const result = addDuration(parseIsoDate(baseInput.value), {
      years: amount.years || 0,
      months: amount.months || 0,
      weeks: amount.weeks || 0,
      days: amount.days || 0
    }, direction.value)
    return { iso: formatIsoDate(result), description: describeDate(result) }
  })
})

const weekOfBase = computed(() => {
  if (!baseInput.value) return undefined
  return attempt(() => isoWeek(parseIsoDate(baseInput.value)))
})

const weekRange = computed(() => attempt(() => {
  const range = isoWeekRange(weekYear.value, weekNumber.value)
  return { start: formatIsoDate(range.start), end: formatIsoDate(range.end), weeks: weeksInIsoYear(weekYear.value) }
}))

const directionItems = [
  { label: 'Add', value: 1 },
  { label: 'Subtract', value: -1 }
]
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Difference between two dates
        </h2>
      </template>
      <div class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField label="Start date">
            <UInput
              v-model="startInput"
              type="date"
              class="w-full"
            />
          </UFormField>
          <UFormField label="End date">
            <UInput
              v-model="endInput"
              type="date"
              class="w-full"
            />
          </UFormField>
        </div>
        <USwitch
          v-model="includeEndDate"
          label="Include the end date"
        />
        <UAlert
          v-if="difference && 'error' in difference"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          :title="difference.error"
        />
        <template v-else-if="difference">
          <p
            v-if="difference.negative"
            class="text-sm text-muted"
          >
            The end date lies before the start date.
          </p>
          <div class="grid grid-cols-2 gap-3 md:grid-cols-3">
            <UCard
              v-for="tile in difference.tiles"
              :key="tile.label"
              variant="subtle"
              :ui="{ body: 'p-3 sm:p-4' }"
            >
              <p class="text-sm text-muted">
                {{ tile.label }}
              </p>
              <p class="text-xl font-semibold tabular-nums">
                {{ tile.value }}
              </p>
            </UCard>
          </div>
        </template>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Add or subtract
        </h2>
      </template>
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-4">
          <UFormField label="Date">
            <UInput
              v-model="baseInput"
              type="date"
            />
          </UFormField>
          <URadioGroup
            v-model="direction"
            :items="directionItems"
            orientation="horizontal"
            variant="table"
          />
        </div>
        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <UFormField
            v-for="unit in (['years', 'months', 'weeks', 'days'] as const)"
            :key="unit"
            :label="unit[0]!.toUpperCase() + unit.slice(1)"
          >
            <UInputNumber
              v-model="amount[unit]"
              :min="0"
              :max="100000"
              class="w-full"
            />
          </UFormField>
        </div>
        <UAlert
          v-if="added && 'error' in added"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          :title="added.error"
        />
        <div
          v-else-if="added"
          class="flex flex-wrap items-center gap-3"
        >
          <p class="font-mono text-2xl font-semibold">
            {{ added.iso }}
          </p>
          <CopyButton
            :value="added.iso"
            label="Copy date"
            icon-only
          />
          <p class="w-full text-sm text-muted">
            {{ added.description }}
          </p>
        </div>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          ISO calendar week
        </h2>
      </template>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="space-y-2">
          <p class="text-sm text-muted">
            The date above ({{ baseInput || '–' }}) is in
          </p>
          <p
            v-if="weekOfBase && !('error' in weekOfBase)"
            class="text-2xl font-semibold"
          >
            Week {{ weekOfBase.week }} of {{ weekOfBase.year }}
          </p>
        </div>
        <div class="space-y-3">
          <div class="flex gap-3">
            <UFormField label="Year">
              <UInputNumber
                v-model="weekYear"
                :min="1"
                :max="9999"
                :format-options="{ useGrouping: false }"
                class="w-32"
              />
            </UFormField>
            <UFormField label="Week">
              <UInputNumber
                v-model="weekNumber"
                :min="1"
                :max="53"
                class="w-28"
              />
            </UFormField>
          </div>
          <UAlert
            v-if="'error' in weekRange!"
            color="warning"
            variant="subtle"
            icon="i-pixelarticons-warning-box"
            :title="weekRange.error"
          />
          <p v-else-if="weekRange">
            Monday <span class="font-mono font-semibold">{{ weekRange.start }}</span>
            to Sunday <span class="font-mono font-semibold">{{ weekRange.end }}</span>
            <span class="block text-sm text-muted">{{ weekYear }} has {{ weekRange.weeks }} weeks.</span>
          </p>
        </div>
      </div>
    </UCard>
  </div>
</template>
