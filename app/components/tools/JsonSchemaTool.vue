<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { analyzeJson } from '~/utils/json'
import { inferSchema, validateJson, type SchemaError } from '~/utils/schema'

// Input stays in memory only and is never stored.
const mode = ref<'generate' | 'validate'>('generate')
const tabs: TabsItem[] = [
  { label: 'Generate schema', value: 'generate', icon: 'i-pixelarticons-wand' },
  { label: 'Validate', value: 'validate', icon: 'i-pixelarticons-check-double' }
]

const example = ref('')
const required = ref(true)
const formats = ref(true)

function parse(input: string, label: string): { value?: unknown, error?: string } {
  if (!input.trim()) return {}
  try {
    return { value: analyzeJson(input).value }
  } catch (e) {
    return { error: `${label}: ${e instanceof Error ? e.message : String(e)}` }
  }
}

const generated = computed(() => {
  const parsed = parse(example.value, 'Example')
  if (parsed.error || parsed.value === undefined) return { error: parsed.error, schema: '' }
  return { schema: JSON.stringify(inferSchema(parsed.value, { required: required.value, formats: formats.value }), null, 2) }
})

const schemaText = ref('')
const dataText = ref('')

function useGenerated() {
  schemaText.value = generated.value.schema
  if (!dataText.value) dataText.value = example.value
  mode.value = 'validate'
}

const validation = computed<{ error?: string, errors?: SchemaError[] }>(() => {
  const schema = parse(schemaText.value, 'Schema')
  const data = parse(dataText.value, 'Data')
  if (schema.error) return { error: schema.error }
  if (data.error) return { error: data.error }
  if (schema.value === undefined || data.value === undefined) return {}
  try {
    return { errors: validateJson(schema.value, data.value) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <template v-if="mode === 'generate'">
      <UCard>
        <div class="space-y-4">
          <UFormField
            label="Example JSON"
            help="Arrays of objects are merged: a property is required only if every item has it."
          >
            <UTextarea
              v-model="example"
              :rows="10"
              autoresize
              :maxrows="24"
              class="w-full font-mono"
              placeholder="{&quot;id&quot;: 1, &quot;name&quot;: &quot;Ada&quot;, &quot;email&quot;: &quot;ada@example.com&quot;}"
            />
          </UFormField>
          <div class="flex flex-wrap gap-x-6 gap-y-2">
            <USwitch
              v-model="required"
              label="Mark properties as required"
            />
            <USwitch
              v-model="formats"
              label="Detect formats (date-time, email, uri, uuid)"
            />
          </div>
        </div>
      </UCard>

      <UAlert
        v-if="generated.error"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-alert"
        title="Invalid JSON"
        :description="generated.error"
      />
      <UCard v-else-if="generated.schema">
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              JSON Schema (draft 2020-12)
            </h2>
            <div class="flex gap-2">
              <CopyButton :value="generated.schema" />
              <UButton
                icon="i-pixelarticons-check-double"
                label="Validate with it"
                color="neutral"
                variant="outline"
                @click="useGenerated"
              />
            </div>
          </div>
        </template>
        <pre class="max-h-[32rem] overflow-auto font-mono text-sm">{{ generated.schema }}</pre>
      </UCard>
    </template>

    <template v-else>
      <UCard>
        <div class="grid gap-4 lg:grid-cols-2">
          <UFormField label="Schema">
            <UTextarea
              v-model="schemaText"
              :rows="14"
              class="w-full font-mono"
              placeholder="{&quot;type&quot;: &quot;object&quot;, ...}"
            />
          </UFormField>
          <UFormField label="Data">
            <UTextarea
              v-model="dataText"
              :rows="14"
              class="w-full font-mono"
              placeholder="JSON to check"
            />
          </UFormField>
        </div>
      </UCard>

      <UAlert
        v-if="validation.error"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-alert"
        title="Cannot validate"
        :description="validation.error"
      />
      <UAlert
        v-else-if="validation.errors && !validation.errors.length"
        color="success"
        variant="subtle"
        icon="i-pixelarticons-checkbox-on"
        title="Valid"
        description="The data matches the schema."
      />
      <UCard v-else-if="validation.errors">
        <template #header>
          <h2 class="font-semibold text-error">
            {{ validation.errors.length }} error{{ validation.errors.length === 1 ? '' : 's' }}
          </h2>
        </template>
        <ul class="space-y-2 text-sm">
          <li
            v-for="(e, i) in validation.errors"
            :key="i"
            class="flex flex-col gap-0.5 sm:flex-row sm:gap-3"
          >
            <code class="shrink-0 font-mono text-muted">{{ e.location || '/' }}</code>
            <span>{{ e.message }}</span>
          </li>
        </ul>
      </UCard>
      <p class="text-sm text-dimmed">
        Validated with the rules of draft 2020-12. References to other files ($ref to URLs) are not loaded.
      </p>
    </template>
  </div>
</template>
