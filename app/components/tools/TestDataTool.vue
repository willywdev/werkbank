<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { FIELD_TYPES, formatRecords, generateRecords, type FakeFormat, type Field, type FieldType, type Locale } from '~/utils/fakedata'

const fields = ref<Field[]>([
  { name: 'id', type: 'id' },
  { name: 'first_name', type: 'firstName' },
  { name: 'last_name', type: 'lastName' },
  { name: 'email', type: 'email' },
  { name: 'city', type: 'city' }
])
const count = ref(10)
const locale = ref<Locale>('de')
const format = ref<FakeFormat>('json')
const table = ref('people')
const seed = ref(0)

const MAX_ROWS = 10_000

const output = computed(() => {
  void seed.value // "Regenerate" bumps the seed to roll new values.
  const valid = fields.value.filter(f => f.name.trim())
  const rows = generateRecords(valid, Math.min(MAX_ROWS, Math.max(1, count.value || 1)), locale.value)
  return formatRecords(rows, valid, format.value, table.value || 'people')
})

const FORMATS: Record<FakeFormat, { mime: string, extension: string }> = {
  json: { mime: 'application/json', extension: 'json' },
  csv: { mime: 'text/csv', extension: 'csv' },
  sql: { mime: 'application/sql', extension: 'sql' }
}

function addField() {
  fields.value.push({ name: `field_${fields.value.length + 1}`, type: 'number' })
}

function setType(field: Field, type: FieldType) {
  field.type = type
}

function download() {
  const { mime, extension } = FORMATS[format.value]
  downloadBlob(new Blob([output.value], { type: mime }), `test-data.${extension}`)
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <div
          v-for="(field, i) in fields"
          :key="i"
          class="flex flex-wrap items-center gap-2"
        >
          <UInput
            v-model="field.name"
            class="w-48 font-mono"
            :aria-label="`Name of field ${i + 1}`"
          />
          <USelect
            :model-value="field.type"
            :items="FIELD_TYPES.map(t => ({ label: t.label, value: t.id }))"
            class="w-48"
            :aria-label="`Type of field ${i + 1}`"
            @update:model-value="setType(field, $event as FieldType)"
          />
          <UButton
            icon="i-pixelarticons-close"
            color="neutral"
            variant="ghost"
            :aria-label="`Remove field ${field.name}`"
            :disabled="fields.length === 1"
            @click="fields.splice(i, 1)"
          />
        </div>
        <UButton
          icon="i-pixelarticons-plus"
          label="Add field"
          color="neutral"
          variant="outline"
          @click="addField"
        />

        <USeparator />

        <div class="flex flex-wrap items-end gap-4">
          <UFormField label="Rows">
            <UInputNumber
              v-model="count"
              :min="1"
              :max="MAX_ROWS"
              class="w-32"
            />
          </UFormField>
          <UFormField label="Language">
            <USelect
              v-model="locale"
              :items="[{ label: 'German', value: 'de' }, { label: 'English', value: 'en' }]"
              class="w-32"
            />
          </UFormField>
          <UFormField label="Format">
            <USelect
              v-model="format"
              :items="[{ label: 'JSON', value: 'json' }, { label: 'CSV', value: 'csv' }, { label: 'SQL INSERT', value: 'sql' }]"
              class="w-36"
            />
          </UFormField>
          <UFormField
            v-if="format === 'sql'"
            label="Table"
          >
            <UInput
              v-model="table"
              class="w-36 font-mono"
            />
          </UFormField>
        </div>
        <p class="text-sm text-dimmed">
          All values are invented. E-mail addresses use the reserved example.com domains, phone numbers come from ranges
          reserved for film and fiction, and IBANs are random digits with a valid check sum.
        </p>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Result
          </h2>
          <div class="flex flex-wrap gap-2">
            <UButton
              icon="i-pixelarticons-reload"
              label="Regenerate"
              color="neutral"
              variant="outline"
              @click="seed++"
            />
            <CopyButton :value="output" />
            <UButton
              icon="i-pixelarticons-download"
              label="Download"
              color="neutral"
              variant="outline"
              @click="download"
            />
          </div>
        </div>
      </template>
      <ClientOnly>
        <pre class="max-h-[32rem] overflow-auto font-mono text-sm">{{ output }}</pre>
      </ClientOnly>
    </UCard>
  </div>
</template>
