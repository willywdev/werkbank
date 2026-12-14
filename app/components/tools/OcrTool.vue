<script setup lang="ts">
import type { Worker as OcrWorker } from 'tesseract.js'
import { formatBytes } from '~/utils/file'
import { IMAGE_MAX_FILE_BYTES } from '~/utils/image'

// Images are recognized in this browser tab and never uploaded. The engine and
// language data come from this site (see modules/ocr-assets.ts).
const file = ref<File | null>(null)
const language = ref<'eng' | 'deu' | 'eng+deu'>('eng+deu')
const text = ref('')
const confidence = ref<number>()
const status = ref('')
const progress = ref(0)
const busy = ref(false)
const error = ref('')
const preview = ref('')

let worker: OcrWorker | undefined
let workerLanguage = ''

async function getWorker(): Promise<OcrWorker> {
  if (worker && workerLanguage === language.value) return worker
  await worker?.terminate()
  const { createWorker, OEM } = await import('tesseract.js')
  const base = new URL(`${useRuntimeConfig().app.baseURL}ocr/`, location.href).href
  worker = await createWorker(language.value.split('+'), OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    // A blob: worker would be blocked by the Content Security Policy.
    workerBlobURL: false,
    logger: (m) => {
      status.value = m.status
      progress.value = Math.round(m.progress * 100)
    }
  })
  workerLanguage = language.value
  return worker
}

onBeforeUnmount(() => {
  worker?.terminate()
  if (preview.value) URL.revokeObjectURL(preview.value)
})

async function recognize() {
  const image = file.value
  if (!image) return
  busy.value = true
  error.value = ''
  text.value = ''
  confidence.value = undefined
  try {
    if (image.size > IMAGE_MAX_FILE_BYTES) throw new Error(`The image is ${formatBytes(image.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
    const result = await (await getWorker()).recognize(image)
    text.value = result.data.text.trim()
    confidence.value = Math.round(result.data.confidence)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
    status.value = ''
  }
}

watch(file, (value) => {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = value ? URL.createObjectURL(value) : ''
  text.value = ''
  if (value) recognize()
})
watch(language, () => file.value && recognize())

// Paste a screenshot with Ctrl+V / Cmd+V anywhere on the page.
function onPaste(event: ClipboardEvent) {
  const item = [...(event.clipboardData?.items ?? [])].find(i => i.type.startsWith('image/'))
  const pasted = item?.getAsFile()
  if (pasted) file.value = new File([pasted], 'pasted-image.png', { type: pasted.type })
}
onMounted(() => window.addEventListener('paste', onPaste))
onBeforeUnmount(() => window.removeEventListener('paste', onPaste))
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="Image"
          help="PNG, JPEG, WebP, BMP or GIF. You can also paste a screenshot with Ctrl+V."
        >
          <UFileUpload
            v-model="file"
            accept="image/*"
            label="Drop an image here"
            description="or click to choose one"
            :file-image="false"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Language">
          <USelect
            v-model="language"
            :items="[{ label: 'English + German', value: 'eng+deu' }, { label: 'English', value: 'eng' }, { label: 'German', value: 'deu' }]"
            class="w-52"
          />
        </UFormField>
        <p class="text-sm text-dimmed">
          The first run loads the recognition engine and language data (about 4 to 8 MB) from this site. Your browser keeps them for next time.
        </p>
      </div>
    </UCard>

    <div
      v-if="busy"
      class="space-y-1"
    >
      <UProgress :model-value="progress" />
      <p class="text-sm text-muted">
        {{ status || 'Starting' }}…
      </p>
    </div>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Recognition failed"
      :description="error"
    />

    <div
      v-if="preview && (text || busy)"
      class="grid gap-6 lg:grid-cols-2"
    >
      <UCard>
        <img
          :src="preview"
          alt="Selected image"
          class="max-h-[32rem] w-full object-contain"
        >
      </UCard>
      <UCard v-if="text">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Text
              <span
                v-if="confidence !== undefined"
                class="ml-2 text-sm font-normal text-muted"
              >{{ confidence }} % confidence</span>
            </h2>
            <CopyButton :value="text" />
          </div>
        </template>
        <UTextarea
          v-model="text"
          :rows="14"
          autoresize
          :maxrows="30"
          class="w-full"
          aria-label="Recognized text"
        />
      </UCard>
    </div>
    <UAlert
      v-else-if="preview && !busy && !error && confidence !== undefined"
      color="warning"
      variant="subtle"
      icon="i-pixelarticons-ai-scan"
      title="No text found in this image"
    />
  </div>
</template>
