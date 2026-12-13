<script setup lang="ts">
import {
  applyPercent, formatAmount, percentChange, percentOf, percentShare, reversePercent, vatFromGross, vatFromNet
} from '~/utils/percent'
import { formatNumber, parseNumber } from '~/utils/units'

type Result = { value: string, note?: string } | { error: string } | undefined

interface Field {
  key: string
  label: string
  model: Record<string, string>
  trailing?: string
}

interface Calculator {
  id: string
  title: string
  fields: Field[]
  result: Result
}

function compute(inputs: string[], run: (...values: number[]) => { value: string, note?: string }): Result {
  if (inputs.some(input => input.trim() === '')) return undefined
  try {
    return run(...inputs.map(parseNumber))
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

const ofInput = reactive({ percent: '15', base: '80' })
const shareInput = reactive({ part: '30', whole: '120' })
const changeInput = reactive({ from: '80', to: '100' })
const applyInput = reactive({ base: '200', percent: '10' })
const reverseInput = reactive({ result: '119', percent: '19' })

const calculators = computed<Calculator[]>(() => [
  {
    id: 'of',
    title: 'Percent of a value',
    fields: [
      { key: 'percent', label: 'Percent', model: ofInput, trailing: '%' },
      { key: 'base', label: 'of', model: ofInput }
    ],
    result: compute([ofInput.percent, ofInput.base], (p, b) => ({ value: formatNumber(percentOf(p!, b!)) }))
  },
  {
    id: 'share',
    title: 'Share in percent',
    fields: [
      { key: 'part', label: 'Part', model: shareInput },
      { key: 'whole', label: 'of the whole', model: shareInput }
    ],
    result: compute([shareInput.part, shareInput.whole], (p, w) => ({ value: `${formatNumber(percentShare(p!, w!))} %` }))
  },
  {
    id: 'change',
    title: 'Percentage change',
    fields: [
      { key: 'from', label: 'From', model: changeInput },
      { key: 'to', label: 'to', model: changeInput }
    ],
    result: compute([changeInput.from, changeInput.to], (a, b) => {
      const change = percentChange(a!, b!)
      return { value: `${change > 0 ? '+' : ''}${formatNumber(change)} %`, note: change > 0 ? 'increase' : change < 0 ? 'decrease' : 'no change' }
    })
  },
  {
    id: 'apply',
    title: 'Increase or decrease by percent',
    fields: [
      { key: 'base', label: 'Value', model: applyInput },
      { key: 'percent', label: 'Change (negative to decrease)', model: applyInput, trailing: '%' }
    ],
    result: compute([applyInput.base, applyInput.percent], (b, p) => ({ value: formatNumber(applyPercent(b!, p!)) }))
  },
  {
    id: 'reverse',
    title: 'Value before a percentage change',
    fields: [
      { key: 'result', label: 'Value after the change', model: reverseInput },
      { key: 'percent', label: 'Change that was applied', model: reverseInput, trailing: '%' }
    ],
    result: compute([reverseInput.result, reverseInput.percent], (r, p) => ({ value: formatNumber(reversePercent(r!, p!)) }))
  }
])

const VAT_RATES = [0, 5, 7, 10, 19, 20, 21, 25]
const vatRate = ref('19')
const vatMode = ref<'net' | 'gross'>('net')
const vatAmount = ref('100')
const vatModes = [
  { label: 'Amount is net', value: 'net' },
  { label: 'Amount is gross', value: 'gross' }
]

const vat = computed(() => {
  if (vatAmount.value.trim() === '' || vatRate.value.trim() === '') return undefined
  try {
    const amount = parseNumber(vatAmount.value)
    const rate = parseNumber(vatRate.value)
    const breakdown = vatMode.value === 'net' ? vatFromNet(amount, rate) : vatFromGross(amount, rate)
    return [
      { label: 'Net', value: formatAmount(breakdown.net), raw: breakdown.net.toFixed(2) },
      { label: `VAT ${formatNumber(rate)} %`, value: formatAmount(breakdown.vat), raw: breakdown.vat.toFixed(2) },
      { label: 'Gross', value: formatAmount(breakdown.gross), raw: breakdown.gross.toFixed(2) }
    ]
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="font-semibold">
          VAT (net ↔ gross)
        </h2>
      </template>
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-4">
          <UFormField
            label="Amount"
            class="min-w-0 flex-1"
          >
            <UInput
              v-model="vatAmount"
              inputmode="decimal"
              size="xl"
              class="w-full font-mono"
            />
          </UFormField>
          <UFormField label="VAT rate">
            <UInput
              v-model="vatRate"
              inputmode="decimal"
              size="xl"
              class="w-28 font-mono"
            >
              <template #trailing>
                <span class="text-muted">%</span>
              </template>
            </UInput>
          </UFormField>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-4">
          <URadioGroup
            v-model="vatMode"
            :items="vatModes"
            orientation="horizontal"
            variant="table"
          />
          <UFieldGroup>
            <UButton
              v-for="rate in VAT_RATES"
              :key="rate"
              :label="`${rate} %`"
              color="neutral"
              :variant="vatRate === String(rate) ? 'solid' : 'outline'"
              @click="vatRate = String(rate)"
            />
          </UFieldGroup>
        </div>
        <UAlert
          v-if="vat && 'error' in vat"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="vat.error"
        />
        <div
          v-else-if="vat"
          class="grid gap-3 sm:grid-cols-3"
        >
          <UCard
            v-for="tile in vat"
            :key="tile.label"
            variant="subtle"
            :ui="{ body: 'p-3 sm:p-4 flex items-center gap-2' }"
          >
            <div class="min-w-0 flex-1">
              <p class="text-sm text-muted">
                {{ tile.label }}
              </p>
              <p class="font-mono text-2xl font-semibold tabular-nums">
                {{ tile.value }}
              </p>
            </div>
            <CopyButton
              :value="tile.raw"
              :label="`Copy ${tile.label}`"
              icon-only
            />
          </UCard>
        </div>
      </div>
    </UCard>

    <div class="grid gap-4 md:grid-cols-2">
      <UCard
        v-for="calculator in calculators"
        :key="calculator.id"
      >
        <template #header>
          <h2 class="font-semibold">
            {{ calculator.title }}
          </h2>
        </template>
        <div class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <UFormField
              v-for="field in calculator.fields"
              :key="field.key"
              :label="field.label"
            >
              <UInput
                v-model="field.model[field.key]"
                inputmode="decimal"
                class="w-full font-mono"
              >
                <template
                  v-if="field.trailing"
                  #trailing
                >
                  <span class="text-muted">{{ field.trailing }}</span>
                </template>
              </UInput>
            </UFormField>
          </div>
          <p
            v-if="calculator.result && 'error' in calculator.result"
            class="text-sm text-error"
          >
            {{ calculator.result.error }}
          </p>
          <div
            v-else-if="calculator.result"
            class="flex items-center gap-2"
          >
            <p class="font-mono text-2xl font-semibold">
              {{ calculator.result.value }}
            </p>
            <span
              v-if="calculator.result.note"
              class="text-sm text-muted"
            >{{ calculator.result.note }}</span>
            <CopyButton
              :value="calculator.result.value"
              label="Copy result"
              icon-only
            />
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>
