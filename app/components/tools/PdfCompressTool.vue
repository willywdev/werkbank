<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { COMPRESS_PRESETS, shrinkTo, type CompressPreset, type JpegImage } from '~/utils/pdfcompress'

// The PDF is processed in memory only and never uploaded.
const MAX_BYTES = 200 * 1024 * 1024

const file = ref<File | null>(null)
const presetId = ref<CompressPreset['id']>('medium')
const busy = ref(false)
const progress = ref<number>()
const error = ref('')
const result = shallowRef<{ blob: Blob, name: string, before: number, images: number, replaced: number }>()

const presetItems = COMPRESS_PRESETS.map(p => ({
  label: p.label,
  value: p.id,
  description: `Photos up to ${p.maxSide} px, quality ${Math.round(p.quality * 100)} %`
}))

watch([file, presetId], () => {
  result.value = undefined
  error.value = ''
})

async function recompress(image: JpegImage, preset: CompressPreset): Promise<JpegImage | undefined> {
  const bitmap = await createImageBitmap(new Blob([image.bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }))
  try {
    const size = shrinkTo(bitmap.width, bitmap.height, preset.maxSide)
    const canvas = new OffscreenCanvas(size.width, size.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, size.width, size.height)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: preset.quality })
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ...size }
  } finally {
    bitmap.close()
  }
}

async function compress() {
  const input = file.value
  if (!input) return
  busy.value = true
  error.value = ''
  progress.value = undefined
  try {
    if (input.size > MAX_BYTES) throw new Error(`The file is ${formatBytes(input.size)}; the limit is ${formatBytes(MAX_BYTES)}.`)
    const preset = COMPRESS_PRESETS.find(p => p.id === presetId.value)!
    const { compressPdf } = await import('~/utils/pdfcompress')
    const out = await compressPdf(new Uint8Array(await input.arrayBuffer()), image => recompress(image, preset), (done, total) => {
      progress.value = Math.round((done / total) * 100)
    })
    result.value = {
      blob: new Blob([out.bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }),
      name: `${input.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
      before: input.size,
      images: out.images,
      replaced: out.replaced
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

const saving = computed(() => result.value ? Math.round((1 - result.value.blob.size / result.value.before) * 100) : 0)
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="PDF"
          :help="`Up to ${formatBytes(MAX_BYTES)}. The file never leaves your browser.`"
        >
          <UFileUpload
            v-model="file"
            accept="application/pdf,.pdf"
            label="Drop a PDF here"
            description="or click to choose one"
            :file-image="false"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Compression">
          <URadioGroup
            v-model="presetId"
            :items="presetItems"
            variant="table"
          />
        </UFormField>
        <p class="text-sm text-muted">
          Photos inside the PDF are scaled down and saved again with a lower JPEG quality. Text, fonts and drawings stay as they are,
          so text remains sharp and selectable. PDFs that consist mostly of text are usually already small.
        </p>
      </div>
      <template #footer>
        <UButton
          icon="i-pixelarticons-collapse"
          label="Compress"
          :loading="busy"
          :disabled="!file"
          @click="compress"
        />
      </template>
    </UCard>

    <UProgress
      v-if="busy && progress !== undefined"
      :model-value="progress"
    />

    <UCard v-if="result">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="space-y-1">
          <p class="font-mono text-lg text-highlighted">
            {{ formatBytes(result.before) }} → {{ formatBytes(result.blob.size) }}
            <span :class="saving > 0 ? 'text-success' : 'text-muted'">({{ saving > 0 ? `−${saving}` : `+${-saving}` }} %)</span>
          </p>
          <p class="text-sm text-muted">
            {{ result.replaced }} of {{ result.images }} image{{ result.images === 1 ? '' : 's' }} made smaller.
            <template v-if="result.images > result.replaced">
              The others were already small, are not JPEG photos (for example screenshots or scans stored losslessly) or use CMYK colours.
            </template>
          </p>
        </div>
        <UButton
          icon="i-pixelarticons-download"
          :label="saving > 0 ? 'Download' : 'Download anyway'"
          :color="saving > 0 ? 'primary' : 'neutral'"
          :variant="saving > 0 ? 'solid' : 'outline'"
          @click="downloadBlob(result.blob, result.name)"
        />
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Something went wrong"
      :description="error"
    />
  </div>
</template>
