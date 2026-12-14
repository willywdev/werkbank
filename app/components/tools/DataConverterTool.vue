<script setup lang="ts">
import type { Delimiter } from '~/utils/csv'
import { DATA_FORMATS, DATA_MAX_BYTES, convertData, guessFormat, parseData, type DataFormat } from '~/utils/dataformat'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'

const from = ref<DataFormat>('json')
const to = ref<DataFormat>('csv')
const input = ref(JSON.stringify([
  { name: 'Ada Lovelace', born: 1815, address: { city: 'London' }, tags: ['math', 'poetry'] },
  { name: 'Grace Hopper', born: 1906, address: { city: 'New York' }, tags: ['compilers'] }
], null, 2))
const baseName = ref('data')
const file = ref<File | null>(null)
const fileError = ref('')

const csvDelimiter = ref<Delimiter | 'auto'>('auto')
const csvOutputDelimiter = ref<Delimiter>(',')
const inferTypes = ref(true)
const nestKeys = ref(true)
const indent = ref(2)
const protectFormulas = ref(false)

const formatItems = DATA_FORMATS.map(f => ({ label: f.label, value: f.id }))
const delimiterItems = [
  { label: 'Comma ,', value: ',' },
  { label: 'Semicolon ;', value: ';' },
  { label: 'Tab', value: '\t' },
  { label: 'Pipe |', value: '|' }
]
const indentItems = [
  { label: '2 spaces', value: 2 },
  { label: '4 spaces', value: 4 }
]
const tableIn = computed(() => from.value === 'csv' || from.value === 'tsv')
const tableOut = computed(() => to.value === 'csv' || to.value === 'tsv')

watch(file, async (selected) => {
  fileError.value = ''
  if (!selected) return
  if (selected.size > DATA_MAX_BYTES) {
    fileError.value = `The file is ${formatBytes(selected.size)}; the limit is ${formatBytes(DATA_MAX_BYTES)}.`
    return
  }
  const text = await selected.text()
  input.value = text
  baseName.value = selected.name.replace(/\.[a-z0-9]+$/i, '') || 'data'
  const guessed = guessFormat(selected.name, text)
  if (guessed) {
    if (guessed === to.value) to.value = from.value
    from.value = guessed
  }
})

function swap() {
  const result = output.value
  ;[from.value, to.value] = [to.value, from.value]
  if (result && 'text' in result) input.value = result.text
}

// Converting large inputs on every keystroke would block typing, so it waits for a short pause.
const output = shallowRef<{ text: string, records?: number } | { error: string }>()
let timer: ReturnType<typeof setTimeout> | undefined
watch([input, from, to, csvDelimiter, csvOutputDelimiter, inferTypes, nestKeys, indent, protectFormulas], () => {
  clearTimeout(timer)
  timer = setTimeout(update, 250)
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

function update() {
  if (input.value.trim() === '') {
    output.value = undefined
    return
  }
  const options = {
    csvDelimiter: csvDelimiter.value,
    csvOutputDelimiter: csvOutputDelimiter.value,
    inferTypes: inferTypes.value,
    nestKeys: nestKeys.value,
    indent: indent.value,
    protectFormulas: protectFormulas.value
  }
  try {
    const text = convertData(input.value, from.value, to.value, options)
    const data = tableIn.value ? parseData(input.value, from.value, options) : undefined
    output.value = { text, records: Array.isArray(data) ? data.length : undefined }
  } catch (e) {
    output.value = { error: e instanceof Error ? e.message : String(e) }
  }
}

function download() {
  if (!output.value || !('text' in output.value)) return
  const format = DATA_FORMATS.find(f => f.id === to.value)!
  downloadBlob(new Blob([output.value.text], { type: `${format.mime};charset=utf-8` }), `${baseName.value}.${format.extension}`)
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <UFormField label="From">
            <USelect
              v-model="from"
              :items="formatItems"
              class="w-32"
            />
          </UFormField>
          <UButton
            icon="i-pixelarticons-sort-horizontal"
            color="neutral"
            variant="outline"
            aria-label="Swap formats and use the output as input"
            @click="swap"
          />
          <UFormField label="To">
            <USelect
              v-model="to"
              :items="formatItems"
              class="w-32"
            />
          </UFormField>
          <UFormField
            v-if="from === 'csv'"
            label="Input delimiter"
          >
            <USelect
              v-model="csvDelimiter"
              :items="[{ label: 'Detect', value: 'auto' }, ...delimiterItems]"
              class="w-40"
            />
          </UFormField>
          <UFormField
            v-if="to === 'csv'"
            label="Output delimiter"
          >
            <USelect
              v-model="csvOutputDelimiter"
              :items="delimiterItems"
              class="w-40"
            />
          </UFormField>
          <UFormField
            v-if="to === 'json' || to === 'yaml'"
            label="Indent"
          >
            <USelect
              v-model="indent"
              :items="indentItems"
              class="w-32"
            />
          </UFormField>
        </div>
        <div class="flex flex-wrap gap-6">
          <USwitch
            v-if="tableIn"
            v-model="inferTypes"
            label="Detect numbers, true/false and empty cells"
          />
          <USwitch
            v-model="nestKeys"
            :label="tableIn ? 'Columns like address.city become nested objects' : 'Nested objects become columns like address.city'"
            :disabled="!tableIn && !tableOut"
          />
          <USwitch
            v-if="tableOut"
            v-model="protectFormulas"
            label="Protect against spreadsheet formulas (prefix =, +, -, @ with ')"
          />
        </div>
      </div>
    </UCard>

    <div class="grid gap-6 lg:grid-cols-2">
      <UCard>
        <div class="space-y-3">
          <UFormField label="Input">
            <UTextarea
              v-model="input"
              :rows="18"
              class="w-full font-mono"
              spellcheck="false"
            />
          </UFormField>
          <UFileUpload
            v-model="file"
            accept=".json,.geojson,.yaml,.yml,.csv,.tsv,.tab,.txt"
            label="Or drop a file"
            :description="`JSON, YAML, CSV or TSV up to ${formatBytes(DATA_MAX_BYTES)}, read in memory only`"
            :file-image="false"
            layout="list"
            class="w-full"
          />
          <UAlert
            v-if="fileError"
            color="error"
            variant="subtle"
            icon="i-pixelarticons-alert"
            :title="fileError"
          />
        </div>
      </UCard>

      <UCard>
        <div class="space-y-3">
          <UAlert
            v-if="output && 'error' in output"
            color="error"
            variant="subtle"
            icon="i-pixelarticons-alert"
            :title="output.error"
          />
          <UFormField
            v-else
            :label="`Output (${DATA_FORMATS.find(f => f.id === to)!.label})`"
          >
            <UTextarea
              :model-value="output && 'text' in output ? output.text : ''"
              :rows="18"
              readonly
              class="w-full font-mono"
            />
          </UFormField>
          <div
            v-if="output && 'text' in output"
            class="flex flex-wrap items-center gap-2"
          >
            <CopyButton :value="output.text" />
            <UButton
              icon="i-pixelarticons-download"
              label="Download"
              color="neutral"
              variant="outline"
              @click="download"
            />
            <UBadge
              v-if="output.records !== undefined"
              color="neutral"
              variant="subtle"
              :label="`${output.records} records`"
            />
          </div>
        </div>
      </UCard>
    </div>
  </div>
</template>
