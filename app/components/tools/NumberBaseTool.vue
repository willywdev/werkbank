<script setup lang="ts">
import {
  bitOperation, formatInteger, groupDigits, parseInteger, signedValue, twosComplement,
  type BitOperation, type BitWidth
} from '~/utils/numbase'

// Input stays in memory only and is never stored.
const input = ref('255')
const inputBase = ref(10)
const customBase = ref(36)
const width = ref<BitWidth>(8)

const BASES = [
  { label: 'Decimal (10)', value: 10 },
  { label: 'Hexadecimal (16)', value: 16 },
  { label: 'Binary (2)', value: 2 },
  { label: 'Octal (8)', value: 8 }
]

const baseItems = computed(() => BASES.some(b => b.value === customBase.value)
  ? BASES
  : [...BASES, { label: `Base ${customBase.value}`, value: customBase.value }])

function tryParse(text: string, base: number): { value?: bigint, error?: string } {
  if (!text.trim()) return {}
  try {
    return { value: parseInteger(text, base) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

const parsed = computed(() => tryParse(input.value, inputBase.value))

const outputs = computed(() => {
  const value = parsed.value.value
  if (value === undefined) return []
  return [
    { label: 'Decimal', value: formatInteger(value, 10), grouped: groupDigits(formatInteger(value, 10), 3, ',') },
    { label: 'Hexadecimal', value: formatInteger(value, 16).toUpperCase(), grouped: groupDigits(formatInteger(value, 16).toUpperCase(), 4) },
    { label: 'Binary', value: formatInteger(value, 2), grouped: groupDigits(formatInteger(value, 2), 4) },
    { label: 'Octal', value: formatInteger(value, 8), grouped: groupDigits(formatInteger(value, 8), 3) },
    { label: `Base ${customBase.value}`, value: formatInteger(value, customBase.value), grouped: formatInteger(value, customBase.value) }
  ]
})

const bits = computed(() => {
  const value = parsed.value.value
  if (value === undefined) return undefined
  const pattern = twosComplement(value, width.value)
  if (!pattern) return { fits: false as const }
  const unsigned = BigInt(`0b${pattern}`)
  return {
    fits: true as const,
    pattern,
    unsigned: unsigned.toString(),
    signed: signedValue(unsigned, width.value).toString(),
    hex: unsigned.toString(16).toUpperCase().padStart(width.value / 4, '0')
  }
})

const operandText = ref('15')
const operation = ref<BitOperation>('and')
const OPERATIONS = [
  { label: 'AND (&)', value: 'and' },
  { label: 'OR (|)', value: 'or' },
  { label: 'XOR (^)', value: 'xor' },
  { label: 'Shift left (<<)', value: 'shl' },
  { label: 'Shift right (>>)', value: 'shr' }
]

const operationResult = computed(() => {
  const a = parsed.value.value
  const b = tryParse(operandText.value, inputBase.value)
  if (a === undefined || b.value === undefined) return { error: b.error }
  try {
    const value = bitOperation(a, b.value, operation.value)
    return { value, text: `${formatInteger(value, 10)} · 0x${formatInteger(value, 16).toUpperCase()} · 0b${formatInteger(value, 2)}` }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="flex flex-wrap items-end gap-4">
        <UFormField
          label="Number"
          class="min-w-64 flex-1"
          help="Prefixes 0x, 0b and 0o, underscores and a minus sign are allowed. Any size."
        >
          <UInput
            v-model="input"
            class="w-full font-mono"
          />
        </UFormField>
        <UFormField label="Input base">
          <USelect
            v-model="inputBase"
            :items="baseItems"
            class="w-48"
          />
        </UFormField>
        <UFormField label="Custom base">
          <UInputNumber
            v-model="customBase"
            :min="2"
            :max="36"
            class="w-28"
          />
        </UFormField>
      </div>
    </UCard>

    <UAlert
      v-if="parsed.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Invalid number"
      :description="parsed.error"
    />

    <template v-else-if="outputs.length">
      <UCard>
        <div class="space-y-4">
          <UFormField
            v-for="row in outputs"
            :key="row.label"
            :label="row.label"
          >
            <div class="flex gap-2">
              <UInput
                :model-value="row.grouped"
                readonly
                class="w-full font-mono"
                :aria-label="row.label"
              />
              <CopyButton
                :value="row.value"
                icon-only
              />
            </div>
          </UFormField>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Two's complement
            </h2>
            <USelect
              v-model="width"
              :items="[8, 16, 32, 64].map(w => ({ label: `${w} bit`, value: w }))"
              class="w-28"
            />
          </div>
        </template>
        <p
          v-if="bits && !bits.fits"
          class="text-sm text-muted"
        >
          The number does not fit into {{ width }} bits.
        </p>
        <div
          v-else-if="bits"
          class="space-y-3"
        >
          <p class="font-mono text-sm break-all">
            {{ groupDigits(bits.pattern, 4) }}
          </p>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted">
              Unsigned
            </dt>
            <dd class="font-mono">
              {{ bits.unsigned }}
            </dd>
            <dt class="text-muted">
              Signed
            </dt>
            <dd class="font-mono">
              {{ bits.signed }}
            </dd>
            <dt class="text-muted">
              Hex
            </dt>
            <dd class="font-mono">
              0x{{ bits.hex }}
            </dd>
          </dl>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            Bit operation
          </h2>
        </template>
        <div class="space-y-4">
          <div class="flex flex-wrap items-end gap-4">
            <UFormField label="Operation">
              <USelect
                v-model="operation"
                :items="OPERATIONS"
                class="w-48"
              />
            </UFormField>
            <UFormField
              :label="`Second value (base ${inputBase})`"
              class="min-w-48 flex-1"
            >
              <UInput
                v-model="operandText"
                class="w-full font-mono"
              />
            </UFormField>
          </div>
          <p
            v-if="operationResult.error"
            class="text-sm text-error"
          >
            {{ operationResult.error }}
          </p>
          <div
            v-else-if="operationResult.text"
            class="flex items-center gap-2"
          >
            <code class="font-mono text-sm break-all">{{ operationResult.text }}</code>
            <CopyButton
              :value="formatInteger(operationResult.value!, inputBase)"
              icon-only
            />
          </div>
        </div>
      </UCard>
    </template>
  </div>
</template>
