<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { analyzeJson, formatJson, minifyJson, type JsonIndent } from '~/utils/json'

const input = ref('')
const indent = ref<JsonIndent>(2)
const sortKeys = ref(false)
const action = ref<'format' | 'minify'>('format')

const indentItems: { label: string, value: JsonIndent }[] = [
  { label: '2 spaces', value: 2 },
  { label: '4 spaces', value: 4 },
  { label: 'Tabs', value: 'tab' }
]

const analysis = computed(() => {
  if (!input.value.trim()) return undefined
  try {
    return { ok: analyzeJson(input.value) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const output = computed(() => {
  if (!analysis.value?.ok) return ''
  return action.value === 'format'
    ? formatJson(input.value, { indent: indent.value, sortKeys: sortKeys.value })
    : minifyJson(input.value, sortKeys.value)
})

function download() {
  downloadBlob(new Blob([output.value], { type: 'application/json' }), 'data.json')
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFormField label="JSON input">
        <UTextarea
          v-model="input"
          :rows="10"
          autoresize
          :maxrows="25"
          class="w-full font-mono"
          placeholder="{&quot;paste&quot;: &quot;your JSON here&quot;}"
          spellcheck="false"
        />
      </UFormField>
      <template #footer>
        <div class="flex flex-wrap items-center gap-4">
          <UFieldGroup>
            <UButton
              label="Format"
              icon="i-pixelarticons-text-align-left"
              :variant="action === 'format' ? 'solid' : 'outline'"
              @click="action = 'format'"
            />
            <UButton
              label="Minify"
              icon="i-pixelarticons-collapse"
              :variant="action === 'minify' ? 'solid' : 'outline'"
              @click="action = 'minify'"
            />
          </UFieldGroup>
          <USelect
            v-if="action === 'format'"
            v-model="indent"
            :items="indentItems"
            class="w-36"
            aria-label="Indentation"
          />
          <USwitch
            v-model="sortKeys"
            label="Sort keys"
          />
          <UBadge
            v-if="analysis?.ok"
            color="success"
            variant="soft"
            icon="i-pixelarticons-checkbox-on"
            label="Valid JSON"
          />
        </div>
      </template>
    </UCard>

    <UAlert
      v-if="analysis?.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Invalid JSON"
      :description="analysis.error"
    />

    <template v-else-if="analysis?.ok">
      <UAlert
        v-if="analysis.ok.unsafeIntegers.length"
        color="warning"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
        title="Some numbers lose precision"
        :description="`These integers are larger than 2^53 − 1 and are rounded when formatted: ${analysis.ok.unsafeIntegers.slice(0, 5).join(', ')}${analysis.ok.unsafeIntegers.length > 5 ? ', …' : ''}. Store such IDs as strings.`"
      />

      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Result
            </h2>
            <div class="flex gap-2">
              <CopyButton :value="output" />
              <UButton
                icon="i-pixelarticons-download"
                label="Download"
                color="neutral"
                variant="subtle"
                @click="download"
              />
            </div>
          </div>
        </template>
        <pre class="max-h-[32rem] overflow-auto font-mono text-sm">{{ output }}</pre>
      </UCard>
    </template>
  </div>
</template>
