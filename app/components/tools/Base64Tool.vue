<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import {
  base64ToBytes, bytesToBase64, decodeText, encodeText, mimeTypeFromDataUrl, toDataUrl, BASE64_MAX_FILE_BYTES
} from '~/utils/base64'
import { downloadBlob } from '~/utils/download'
import { formatBytes, readFileBytes } from '~/utils/file'

const mode = ref<'text' | 'file'>('text')
const tabs: TabsItem[] = [
  { label: 'Text', value: 'text', icon: 'i-pixelarticons-text-start-t' },
  { label: 'File', value: 'file', icon: 'i-pixelarticons-file' }
]

// Text: both fields are editable; the other one follows.
const plain = ref('')
const encoded = ref('')
const urlSafe = ref(false)
const textError = ref('')

function onPlainInput(value: string) {
  plain.value = value
  textError.value = ''
  encoded.value = encodeText(value, urlSafe.value)
}

function onEncodedInput(value: string) {
  encoded.value = value
  textError.value = ''
  try {
    plain.value = decodeText(value)
  } catch (e) {
    textError.value = e instanceof Error ? e.message : String(e)
  }
}

watch(urlSafe, () => onPlainInput(plain.value))

// File → Base64
const file = ref<File | null>(null)
const asDataUrl = ref(false)
const fileOutput = ref('')
const fileError = ref('')

watch([file, asDataUrl], async () => {
  fileError.value = ''
  fileOutput.value = ''
  if (!file.value) return
  try {
    const bytes = await readFileBytes(file.value, BASE64_MAX_FILE_BYTES)
    fileOutput.value = asDataUrl.value ? toDataUrl(bytes, file.value.type) : bytesToBase64(bytes)
  } catch (e) {
    fileError.value = e instanceof Error ? e.message : String(e)
  }
})

// Base64 → file
const decodeInput = ref('')
const filename = ref('decoded.bin')
const decodeError = ref('')

const decodedBytes = computed(() => {
  if (!decodeInput.value.trim()) return undefined
  try {
    return base64ToBytes(decodeInput.value)
  } catch {
    return undefined
  }
})

watch(decodeInput, (value) => {
  decodeError.value = ''
  if (!value.trim()) return
  try {
    base64ToBytes(value)
  } catch (e) {
    decodeError.value = e instanceof Error ? e.message : String(e)
  }
})

function download() {
  if (!decodedBytes.value) return
  const type = mimeTypeFromDataUrl(decodeInput.value) ?? 'application/octet-stream'
  downloadBlob(new Blob([decodedBytes.value as Uint8Array<ArrayBuffer>], { type }), filename.value.trim() || 'decoded.bin')
}
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <template v-if="mode === 'text'">
      <UCard>
        <div class="grid gap-6 lg:grid-cols-2">
          <UFormField
            label="Text"
            help="Encoded as UTF-8."
          >
            <UTextarea
              :model-value="plain"
              :rows="8"
              autoresize
              class="w-full"
              placeholder="Type or paste text to encode"
              @update:model-value="onPlainInput(String($event))"
            />
          </UFormField>
          <UFormField
            label="Base64"
            :error="textError || undefined"
          >
            <UTextarea
              :model-value="encoded"
              :rows="8"
              autoresize
              class="w-full font-mono"
              placeholder="Or paste Base64 to decode"
              @update:model-value="onEncodedInput(String($event))"
            />
          </UFormField>
        </div>
        <template #footer>
          <div class="flex flex-wrap items-center gap-4">
            <USwitch
              v-model="urlSafe"
              label="URL-safe alphabet (- and _ , no padding)"
            />
            <CopyButton
              :value="plain"
              label="Copy text"
            />
            <CopyButton
              :value="encoded"
              label="Copy Base64"
            />
          </div>
        </template>
      </UCard>
    </template>

    <template v-else>
      <UCard>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            File to Base64
          </h2>
        </template>
        <div class="space-y-4">
          <UFileUpload
            v-model="file"
            label="Drop a file here"
            :description="`or click to choose one (up to ${formatBytes(BASE64_MAX_FILE_BYTES)}, processed in memory only)`"
            :file-image="false"
            class="w-full"
          />
          <USwitch
            v-model="asDataUrl"
            label="Output as data URL"
          />
          <UAlert
            v-if="fileError"
            color="error"
            variant="subtle"
            icon="i-pixelarticons-alert"
            title="Cannot encode the file"
            :description="fileError"
          />
          <template v-else-if="fileOutput">
            <UTextarea
              :model-value="fileOutput"
              readonly
              :rows="6"
              class="w-full font-mono"
              aria-label="Base64 output"
            />
            <CopyButton :value="fileOutput" />
          </template>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            Base64 to file
          </h2>
        </template>
        <div class="space-y-4">
          <UFormField
            label="Base64 or data URL"
            :error="decodeError || undefined"
          >
            <UTextarea
              v-model="decodeInput"
              :rows="6"
              class="w-full font-mono"
              placeholder="Paste Base64 here"
            />
          </UFormField>
          <div class="flex flex-wrap items-end gap-2">
            <UFormField label="File name">
              <UInput v-model="filename" />
            </UFormField>
            <UButton
              icon="i-pixelarticons-download"
              :label="decodedBytes ? `Download (${formatBytes(decodedBytes.length)})` : 'Download'"
              :disabled="!decodedBytes"
              @click="download"
            />
          </div>
        </div>
      </UCard>
    </template>
  </div>
</template>
