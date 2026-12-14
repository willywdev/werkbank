<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { parseUrl, urlDecode, urlEncode, type QueryParam, type UrlEncodeMode } from '~/utils/url'

const modes: { label: string, value: UrlEncodeMode, description: string }[] = [
  { label: 'Component', value: 'component', description: 'encodeURIComponent: for a single query value or path segment' },
  { label: 'Full URL', value: 'uri', description: 'encodeURI: keeps / ? & = and other URL structure characters' },
  { label: 'Form', value: 'form', description: 'application/x-www-form-urlencoded: spaces become +' }
]

const mode = ref<UrlEncodeMode>('component')
const decoded = ref('')
const encoded = ref('')
const codecError = ref('')

function onDecodedInput(value: string) {
  decoded.value = value
  codecError.value = ''
  try {
    encoded.value = urlEncode(value, mode.value)
  } catch (e) {
    codecError.value = e instanceof Error ? e.message : String(e)
  }
}

function onEncodedInput(value: string) {
  encoded.value = value
  codecError.value = ''
  try {
    decoded.value = urlDecode(value, mode.value)
  } catch (e) {
    codecError.value = e instanceof Error ? e.message : String(e)
  }
}

watch(mode, () => onDecodedInput(decoded.value))

const urlInput = ref('')
const parsed = computed(() => {
  if (!urlInput.value.trim()) return undefined
  try {
    return { url: parseUrl(urlInput.value) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const parts = computed(() => {
  const url = parsed.value?.url
  if (!url) return []
  return [
    { label: 'Protocol', value: url.protocol },
    { label: 'Username', value: url.username },
    { label: 'Password', value: url.password },
    { label: 'Host', value: url.hostname },
    { label: 'Port', value: url.port },
    { label: 'Path', value: url.pathname },
    { label: 'Query', value: url.search },
    { label: 'Fragment', value: url.hash },
    { label: 'Origin', value: url.origin }
  ].filter(part => part.value)
})

const columns: TableColumn<QueryParam>[] = [
  { accessorKey: 'key', header: 'Parameter' },
  { accessorKey: 'value', header: 'Value (decoded)' }
]
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Encode & decode
        </h2>
      </template>

      <div class="space-y-4">
        <URadioGroup
          v-model="mode"
          :items="modes"
          orientation="horizontal"
          legend="Mode"
        />
        <div class="grid gap-6 lg:grid-cols-2">
          <UFormField label="Decoded">
            <UTextarea
              :model-value="decoded"
              :rows="5"
              autoresize
              class="w-full"
              placeholder="Plain text"
              @update:model-value="onDecodedInput(String($event))"
            />
          </UFormField>
          <UFormField
            label="Encoded"
            :error="codecError || undefined"
          >
            <UTextarea
              :model-value="encoded"
              :rows="5"
              autoresize
              class="w-full font-mono"
              placeholder="Percent-encoded text"
              @update:model-value="onEncodedInput(String($event))"
            />
          </UFormField>
        </div>
        <div class="flex flex-wrap gap-2">
          <CopyButton
            :value="decoded"
            label="Copy decoded"
          />
          <CopyButton
            :value="encoded"
            label="Copy encoded"
          />
        </div>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          URL parser
        </h2>
      </template>

      <div class="space-y-4">
        <UFormField label="URL">
          <UInput
            v-model="urlInput"
            class="w-full font-mono"
            placeholder="https://example.com/search?q=werkbank&lang=en#top"
          />
        </UFormField>

        <UAlert
          v-if="parsed?.error"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          title="Cannot parse the URL"
          :description="parsed.error"
        />

        <template v-else-if="parsed?.url">
          <dl class="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
            <template
              v-for="part in parts"
              :key="part.label"
            >
              <dt class="text-sm text-muted">
                {{ part.label }}
              </dt>
              <dd class="font-mono text-sm break-all">
                {{ part.value }}
              </dd>
            </template>
          </dl>

          <UTable
            v-if="parsed.url.params.length"
            :data="parsed.url.params"
            :columns="columns"
            class="font-mono"
          />
          <p
            v-else
            class="text-sm text-muted"
          >
            The URL has no query parameters.
          </p>
        </template>
      </div>
    </UCard>
  </div>
</template>
