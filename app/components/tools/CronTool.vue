<script setup lang="ts">
import { describeCron, nextRuns, parseCron, summarizeFields } from '~/utils/cron'

const expression = ref('0 9 * * 1-5')
const utc = ref(false)

const presets = [
  { label: 'Every 5 minutes', value: '*/5 * * * *' },
  { label: 'Hourly', value: '@hourly' },
  { label: 'Daily at midnight', value: '@daily' },
  { label: 'Weekdays at 09:00', value: '0 9 * * 1-5' },
  { label: 'Monthly', value: '@monthly' }
]

// Next runs depend on the current time, so they are only computed in the browser.
const now = ref<Date>()
onMounted(() => {
  now.value = new Date()
})

const result = computed(() => {
  try {
    const schedule = parseCron(expression.value)
    return {
      description: describeCron(schedule),
      fields: summarizeFields(schedule),
      runs: now.value ? nextRuns(schedule, now.value, { count: 10, utc: utc.value }) : []
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const runFormat = computed(() => new Intl.DateTimeFormat('en', {
  weekday: 'short',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: utc.value ? 'UTC' : undefined,
  timeZoneName: 'short'
}))
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="Cron expression"
          help="Five fields: minute hour day-of-month month day-of-week. Macros like @daily work too."
        >
          <UInput
            v-model="expression"
            size="xl"
            class="w-full font-mono"
            spellcheck="false"
          />
        </UFormField>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="preset in presets"
            :key="preset.value"
            :label="preset.label"
            size="sm"
            color="neutral"
            variant="subtle"
            @click="expression = preset.value"
          />
        </div>
      </div>
    </UCard>

    <UAlert
      v-if="result.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Invalid cron expression"
      :description="result.error"
    />

    <template v-else>
      <UAlert
        color="info"
        variant="subtle"
        icon="i-pixelarticons-clock"
        :title="result.description"
      />

      <div class="grid gap-6 lg:grid-cols-2">
        <UCard>
          <template #header>
            <h2 class="font-semibold text-highlighted">
              Fields
            </h2>
          </template>
          <dl class="grid grid-cols-[auto_auto_1fr] gap-x-4 gap-y-2 text-sm">
            <template
              v-for="field in result.fields"
              :key="field.label"
            >
              <dt class="text-muted">
                {{ field.label }}
              </dt>
              <dd class="font-mono">
                {{ field.source }}
              </dd>
              <dd class="break-words">
                {{ field.values }}
              </dd>
            </template>
          </dl>
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-semibold text-highlighted">
                Next runs
              </h2>
              <USwitch
                v-model="utc"
                label="UTC"
              />
            </div>
          </template>
          <ol
            v-if="result.runs?.length"
            class="space-y-1 font-mono text-sm"
          >
            <li
              v-for="run in result.runs"
              :key="run.getTime()"
            >
              {{ runFormat.format(run) }}
            </li>
          </ol>
          <p
            v-else-if="now"
            class="text-sm text-muted"
          >
            This schedule never runs within the next eight years (for example 31 February).
          </p>
        </UCard>
      </div>
    </template>
  </div>
</template>
