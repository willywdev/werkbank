<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import {
  IMAGE_MAX_FILE_BYTES, IMAGE_MAX_FILES, OUTPUT_FORMATS, UNSUPPORTED_INPUT, encoderQuality, findFormat, outputFilename,
  sniffImageType, svgIntrinsicSize, targetSize, type OutputFormat, type ResizeOptions
} from '~/utils/image'
import { createZip } from '~/utils/zip'

interface Job {
  id: number
  file: File
  status: 'waiting' | 'working' | 'done' | 'error'
  error?: string
  input?: { type: string, width: number, height: number }
  output?: { blob: Blob, url: string, name: string, format: string, width: number, height: number }
}

const files = ref<File[] | null>(null)
const jobs = ref<Job[]>([])
const tooMany = ref(0)
const busy = ref(false)

const format = ref<OutputFormat>('webp')
const quality = ref(85)
const resizeMode = ref<ResizeOptions['mode']>('none')
const maxWidth = ref<number | null>(1920)
const maxHeight = ref<number | null>(null)
const scale = ref(50)
const fillBackground = ref(false)
const background = ref('#ffffff')

const formatItems = OUTPUT_FORMATS.map(f => ({ label: f.label, value: f.id, description: f.lossy ? 'lossy, small' : 'lossless' }))
const resizeItems = [
  { label: 'Keep size', value: 'none' },
  { label: 'Fit into', value: 'fit' },
  { label: 'Scale', value: 'scale' }
]
const selected = computed(() => findFormat(format.value))
const needsBackground = computed(() => !selected.value.transparency || fillBackground.value)

function releaseOutputs() {
  for (const job of jobs.value) if (job.output) URL.revokeObjectURL(job.output.url)
}

let nextId = 0
watch(files, (list) => {
  releaseOutputs()
  const all = list ?? []
  tooMany.value = Math.max(0, all.length - IMAGE_MAX_FILES)
  jobs.value = all.slice(0, IMAGE_MAX_FILES).map(file => ({ id: nextId++, file, status: 'waiting' }))
})
onBeforeUnmount(releaseOutputs)

function resizeOptions(): ResizeOptions {
  if (resizeMode.value === 'fit') return { mode: 'fit', maxWidth: maxWidth.value ?? undefined, maxHeight: maxHeight.value ?? undefined }
  if (resizeMode.value === 'scale') return { mode: 'scale', percent: scale.value }
  return { mode: 'none' }
}

async function decode(file: File): Promise<{ image: HTMLImageElement, type: string, width: number, height: number, release: () => void }> {
  if (file.size > IMAGE_MAX_FILE_BYTES) throw new Error(`The file is ${formatBytes(file.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
  const type = sniffImageType(new Uint8Array(await file.slice(0, 1024).arrayBuffer()))
  if (!type) throw new Error('This is not an image format the browser can read.')
  if (type === 'heic') throw new Error(UNSUPPORTED_INPUT.heic)

  let svgSize: { width: number, height: number } | undefined
  if (type === 'svg') {
    svgSize = svgIntrinsicSize(await file.text())
    if (!svgSize) throw new Error('The SVG has no size. Add width and height or a viewBox to it.')
  }
  // The image is read from a blob: URL; SVGs loaded as images cannot run scripts or load other files.
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new Error(UNSUPPORTED_INPUT[type] ?? 'The browser could not decode this image. It may be damaged.')
  }
  return {
    image,
    type: type.toUpperCase(),
    width: svgSize?.width ?? image.naturalWidth,
    height: svgSize?.height ?? image.naturalHeight,
    release: () => URL.revokeObjectURL(url)
  }
}

async function convert(job: Job) {
  job.status = 'working'
  const decoded = await decode(job.file)
  try {
    job.input = { type: decoded.type, width: Math.round(decoded.width), height: Math.round(decoded.height) }
    const size = targetSize(decoded.width, decoded.height, resizeOptions())
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('The browser could not create a drawing surface.')
    if (needsBackground.value) {
      ctx.fillStyle = background.value
      ctx.fillRect(0, 0, size.width, size.height)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(decoded.image, 0, 0, size.width, size.height)
    const info = selected.value
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, info.mime, info.lossy ? encoderQuality(quality.value) : undefined))
    canvas.width = canvas.height = 0
    if (!blob) throw new Error('The browser could not create the image. It may be too large.')
    // Browsers fall back to PNG for types they cannot encode (for example WebP in older Safari).
    if (blob.type !== info.mime) throw new Error(`This browser cannot create ${info.label} files. Choose another format.`)
    job.output = { blob, url: URL.createObjectURL(blob), name: outputFilename(job.file.name, format.value), format: info.label, ...size }
    job.status = 'done'
  } finally {
    decoded.release()
  }
}

async function convertAll() {
  busy.value = true
  releaseOutputs()
  for (const job of jobs.value) {
    job.output = undefined
    job.error = undefined
    job.status = 'waiting'
  }
  // One after another keeps memory use low for large photos.
  for (const job of jobs.value) {
    try {
      await convert(job)
    } catch (e) {
      job.status = 'error'
      job.error = e instanceof Error ? e.message : String(e)
    }
  }
  busy.value = false
}

const done = computed(() => jobs.value.filter(job => job.output))
const totals = computed(() => ({
  before: done.value.reduce((sum, job) => sum + job.file.size, 0),
  after: done.value.reduce((sum, job) => sum + job.output!.blob.size, 0)
}))

function change(before: number, after: number): string {
  const percent = Math.round(((after - before) / before) * 100)
  return `${percent > 0 ? '+' : ''}${percent} %`
}

async function downloadZip() {
  const entries = await Promise.all(done.value.map(async job => ({
    name: job.output!.name,
    data: new Uint8Array(await job.output!.blob.arrayBuffer())
  })))
  downloadBlob(new Blob([createZip(entries)], { type: 'application/zip' }), 'images.zip')
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFileUpload
          v-model="files"
          multiple
          layout="list"
          accept="image/*,.svg,.ico,.bmp,.avif"
          label="Drop images here"
          :description="`PNG, JPEG, WebP, GIF, BMP, ICO, SVG or AVIF – up to ${IMAGE_MAX_FILES} files of ${formatBytes(IMAGE_MAX_FILE_BYTES)} each`"
          class="w-full"
        />
        <UAlert
          v-if="tooMany"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-warning-box"
          :title="`Only the first ${IMAGE_MAX_FILES} files are converted; ${tooMany} were skipped.`"
        />
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Output
        </h2>
      </template>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="space-y-4">
          <UFormField label="Format">
            <URadioGroup
              v-model="format"
              :items="formatItems"
              orientation="horizontal"
              variant="table"
            />
          </UFormField>
          <UFormField
            v-if="selected.lossy"
            :label="`Quality: ${quality} %`"
          >
            <USlider
              v-model="quality"
              :min="1"
              :max="100"
              class="pt-3"
            />
          </UFormField>
          <USwitch
            v-if="selected.transparency"
            v-model="fillBackground"
            label="Replace transparency with a colour"
          />
          <UFormField
            v-if="needsBackground"
            label="Background colour"
            :help="selected.transparency ? undefined : `${selected.label} has no transparency; transparent areas get this colour.`"
          >
            <div class="flex gap-2">
              <UPopover>
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-pixelarticons-pipette"
                  aria-label="Pick the background colour"
                />
                <template #content>
                  <UColorPicker
                    v-model="background"
                    class="p-2"
                  />
                </template>
              </UPopover>
              <UInput
                v-model="background"
                class="w-32 font-mono"
                spellcheck="false"
              />
            </div>
          </UFormField>
        </div>
        <div class="space-y-4">
          <UFormField label="Size">
            <URadioGroup
              v-model="resizeMode"
              :items="resizeItems"
              orientation="horizontal"
              variant="table"
            />
          </UFormField>
          <div
            v-if="resizeMode === 'fit'"
            class="grid grid-cols-2 gap-3"
          >
            <UFormField
              label="Max. width (px)"
              help="Images are only made smaller."
            >
              <UInputNumber
                v-model="maxWidth"
                :min="1"
                :max="20000"
                :format-options="{ useGrouping: false }"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Max. height (px)">
              <UInputNumber
                v-model="maxHeight"
                :min="1"
                :max="20000"
                :format-options="{ useGrouping: false }"
                class="w-full"
              />
            </UFormField>
          </div>
          <UFormField
            v-else-if="resizeMode === 'scale'"
            :label="`Scale: ${scale} %`"
          >
            <USlider
              v-model="scale"
              :min="5"
              :max="400"
              :step="5"
              class="pt-3"
            />
          </UFormField>
          <p class="text-sm text-muted">
            Converting re-encodes the pixels, which also removes metadata such as camera details and GPS location.
            Animated GIFs keep only their first frame.
          </p>
        </div>
      </div>
      <template #footer>
        <UButton
          icon="i-pixelarticons-reload"
          :label="jobs.length > 1 ? `Convert ${jobs.length} images` : 'Convert'"
          :loading="busy"
          :disabled="jobs.length === 0 || busy"
          @click="convertAll"
        />
      </template>
    </UCard>

    <UCard v-if="jobs.some(job => job.status !== 'waiting')">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-semibold">
            Results
          </h2>
          <div
            v-if="done.length"
            class="flex flex-wrap items-center gap-2"
          >
            <span class="text-sm text-muted">
              {{ formatBytes(totals.before) }} → {{ formatBytes(totals.after) }} ({{ change(totals.before, totals.after) }})
            </span>
            <UButton
              v-if="done.length > 1"
              icon="i-pixelarticons-archive"
              label="Download all as ZIP"
              :disabled="busy"
              @click="downloadZip"
            />
          </div>
        </div>
      </template>
      <ul class="divide-y divide-default">
        <li
          v-for="job in jobs"
          :key="job.id"
          class="flex flex-wrap items-center gap-4 py-3"
        >
          <img
            v-if="job.output"
            :src="job.output.url"
            :alt="`Preview of ${job.output.name}`"
            class="size-16 rounded-md object-contain ring ring-default"
          >
          <div
            v-else
            class="flex size-16 items-center justify-center rounded-md bg-elevated"
          >
            <UIcon
              :name="job.status === 'error' ? 'i-pixelarticons-image-broken' : 'i-pixelarticons-image'"
              class="size-6 text-muted"
            />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium">
              {{ job.output?.name ?? job.file.name }}
            </p>
            <p
              v-if="job.status === 'error'"
              class="text-sm text-error"
            >
              {{ job.error }}
            </p>
            <p
              v-else-if="job.output && job.input"
              class="text-sm text-muted"
            >
              {{ job.input.type }} {{ job.input.width }} × {{ job.input.height }}, {{ formatBytes(job.file.size) }}
              → {{ job.output.format }} {{ job.output.width }} × {{ job.output.height }}, {{ formatBytes(job.output.blob.size) }}
              ({{ change(job.file.size, job.output.blob.size) }})
            </p>
            <p
              v-else
              class="text-sm text-muted"
            >
              {{ job.status === 'working' ? 'Converting…' : 'Waiting…' }}
            </p>
          </div>
          <UButton
            v-if="job.output"
            icon="i-pixelarticons-download"
            color="neutral"
            variant="outline"
            label="Download"
            @click="downloadBlob(job.output.blob, job.output.name)"
          />
        </li>
      </ul>
    </UCard>
  </div>
</template>
