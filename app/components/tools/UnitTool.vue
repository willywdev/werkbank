<script setup lang="ts">
import { UNIT_CATEGORIES, convertAll, findCategory, formatNumber, parseNumber } from '~/utils/units'

const DEFAULT_UNIT: Record<string, string> = {
  length: 'm', mass: 'kg', temperature: 'c', data: 'MB', area: 'm2', volume: 'l', speed: 'kmh', time: 'h'
}

const categoryId = ref('length')
const fromId = ref('m')
const input = ref('1')

const tabs = UNIT_CATEGORIES.map(c => ({ label: c.label, icon: c.icon, value: c.id }))
const category = computed(() => findCategory(categoryId.value))
const unitItems = computed(() => category.value.units.map(u => ({ label: `${u.label} (${u.symbol})`, value: u.id })))

watch(categoryId, (id) => {
  fromId.value = DEFAULT_UNIT[id] ?? findCategory(id).units[0]!.id
})

const result = computed(() => {
  if (input.value.trim() === '') return undefined
  try {
    const value = parseNumber(input.value)
    return {
      rows: convertAll(value, categoryId.value, fromId.value).map(row => ({
        id: row.unit.id,
        label: row.unit.label,
        symbol: row.unit.symbol,
        value: formatNumber(row.value),
        source: row.unit.id === fromId.value
      }))
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

function useAsInput(id: string, value: string) {
  fromId.value = id
  input.value = value
}
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="categoryId"
      :items="tabs"
      :content="false"
      variant="pill"
      color="neutral"
      class="w-full overflow-x-auto"
    />

    <UCard>
      <div class="flex flex-wrap items-end gap-4">
        <UFormField
          label="Value"
          class="min-w-0 flex-1"
        >
          <UInput
            v-model="input"
            inputmode="decimal"
            size="xl"
            class="w-full font-mono"
            spellcheck="false"
          />
        </UFormField>
        <UFormField label="Unit">
          <USelect
            v-model="fromId"
            :items="unitItems"
            size="xl"
            class="w-64"
          />
        </UFormField>
      </div>
    </UCard>

    <UAlert
      v-if="result && 'error' in result"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      :title="result.error"
    />
    <div
      v-else-if="result"
      class="grid gap-3 sm:grid-cols-2"
    >
      <UCard
        v-for="row in result.rows"
        :key="row.id"
        :variant="row.source ? 'soft' : 'outline'"
        :ui="{ root: row.source ? 'bg-tertiary/10 ring-1 ring-tertiary/40' : '', body: 'p-3 sm:p-4 flex items-center gap-3' }"
      >
        <div class="min-w-0 flex-1">
          <p class="text-sm text-muted">
            {{ row.label }}
          </p>
          <p class="break-all font-mono text-lg font-semibold">
            {{ row.value }} <span class="text-muted">{{ row.symbol }}</span>
          </p>
        </div>
        <UTooltip
          v-if="!row.source"
          text="Use as input"
        >
          <UButton
            icon="i-pixelarticons-arrow-bar-up"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="`Use ${row.label} as input`"
            @click="useAsInput(row.id, row.value)"
          />
        </UTooltip>
        <CopyButton
          :value="row.value"
          :label="`Copy ${row.label}`"
          icon-only
        />
      </UCard>
    </div>
  </div>
</template>
