<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { IMAGE_MAX_FILE_BYTES, IMAGE_MAX_FILES, IMAGE_MAX_PIXELS, sniffImageType } from '~/utils/image'
import type { PngJob, PngResult } from '~/utils/pngquant'
import { createZip } from '~/utils/zip'

interface Job {
  id: number
  file: File
  url: string
  status: 'waiting' | 'working' | 'done' | 'error'
  error?: string
  output?: { blob: Blob, url: string, kept: boolean }
}

const MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' } as const

const files = ref<File[] | null>(null)
const jobs = ref<Job[]>([])
const busy = ref(false)
const colors = ref(256)
const lossless = ref(false)
const quality = ref(75)
const compareId = ref<number>()
const split = ref(50)

function release(list: Job[]) {
  for (const job of list) {
    URL.revokeObjectURL(job.url)
    if (job.output && !job.output.kept) URL.revokeObjectURL(job.output.url)
  }
}

let nextId = 0
watch(files, (list) => {
  release(jobs.value)
  jobs.value = (list ?? []).slice(0, IMAGE_MAX_FILES).map(file => ({ id: nextId++, file, url: URL.createObjectURL(file), status: 'waiting' }))
  compareId.value = undefined
})

let worker: Worker | undefined
onBeforeUnmount(() => {
  release(jobs.value)
  worker?.terminate()
})

function quantize(job: PngJob): Promise<Uint8Array> {
  worker ??= new Worker(new URL('../../workers/pngquant.worker.ts', import.meta.url), { type: 'module' })
  const w = worker
  return new Promise((resolve, reject) => {
    w.onmessage = (event: MessageEvent<PngResult>) => 'png' in event.data ? resolve(new Uint8Array(event.data.png)) : reject(new Error(event.data.error))
    w.onerror = () => reject(new Error('The PNG encoder stopped unexpectedly.'))
    w.postMessage(job, [job.rgba])
  })
}

async function compress(job: Job) {
  if (job.file.size > IMAGE_MAX_FILE_BYTES) throw new Error(`The file is ${formatBytes(job.file.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
  const type = sniffImageType(new Uint8Array(await job.file.slice(0, 1024).arrayBuffer()))
  if (type !== 'png' && type !== 'jpeg' && type !== 'webp') throw new Error('Only PNG, JPEG and WebP can be compressed here. Convert other formats with the Image Converter.')
  const bitmap = await createImageBitmap(job.file).catch(() => {
    throw new Error('The browser could not decode this image.')
  })
  let blob: Blob
  try {
    if (bitmap.width * bitmap.height > IMAGE_MAX_PIXELS) throw new Error(`The image has more than ${IMAGE_MAX_PIXELS / 1e6} megapixels.`)
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('The browser could not create a drawing surface.')
    ctx.drawImage(bitmap, 0, 0)
    if (type === 'png' && !lossless.value) {
      const pixels = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data
      const png = await quantize({ rgba: pixels.buffer as ArrayBuffer, width: bitmap.width, height: bitmap.height, colors: colors.value })
      blob = new Blob([png as Uint8Array<ArrayBuffer>], { type: MIME.png })
    } else {
      blob = await canvas.convertToBlob({ type: MIME[type], quality: quality.value / 100 })
      if (blob.type !== MIME[type]) throw new Error('This browser cannot write this format.')
    }
  } finally {
    bitmap.close()
  }
  // Never hand out a larger file: the original is kept if it was already smaller.
  job.output = blob.size < job.file.size
    ? { blob, url: URL.createObjectURL(blob), kept: false }
    : { blob: job.file, url: job.url, kept: true }
}

async function compressAll() {
  busy.value = true
  for (const job of jobs.value) {
    if (job.output && !job.output.kept) URL.revokeObjectURL(job.output.url)
    job.output = undefined
    job.error = undefined
    job.status = 'waiting'
  }
  for (const job of jobs.value) {
    job.status = 'working'
    try {
      await compress(job)
      job.status = 'done'
    } catch (e) {
      job.status = 'error'
      job.error = e instanceof Error ? e.message : String(e)
    }
  }
  compareId.value ??= jobs.value.find(job => job.output && !job.output.kept)?.id
  busy.value = false
}

const done = computed(() => jobs.value.filter(job => job.output))
const totals = computed(() => ({
  before: done.value.reduce((sum, job) => sum + job.file.size, 0),
  after: done.value.reduce((sum, job) => sum + job.output!.blob.size, 0)
}))
const compared = computed(() => jobs.value.find(job => job.id === compareId.value && job.output))

function saving(before: number, after: number): string {
  return `−${Math.round((1 - after / before) * 100)} %`
}

async function downloadZip() {
  const entries = await Promise.all(done.value.map(async job => ({ name: job.file.name, data: new Uint8Array(await job.output!.blob.arrayBuffer()) })))
  downloadBlob(new Blob([createZip(entries)], { type: 'application/zip' }), 'compressed-images.zip')
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFileUpload
        v-model="files"
        multiple
        layout="list"
        accept="image/png,image/jpeg,image/webp"
        label="Drop images here"
        :description="`PNG, JPEG or WebP – up to ${IMAGE_MAX_FILES} files of ${formatBytes(IMAGE_MAX_FILE_BYTES)} each, no limit per day`"
        class="w-full"
      />
    </UCard>

    <UCard>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="space-y-3">
          <h2 class="font-semibold">
            PNG
          </h2>
          <UFormField
            :label="lossless ? 'Colours: all' : `Colours: ${colors}`"
            help="Fewer colours make smaller files. 256 is hard to tell apart from the original for most graphics and screenshots."
          >
            <USlider
              v-model="colors"
              :min="2"
              :max="256"
              :disabled="lossless"
              class="pt-3"
            />
          </UFormField>
          <USwitch
            v-model="lossless"
            label="Lossless (keep every colour, only re-encode)"
          />
        </div>
        <div class="space-y-3">
          <h2 class="font-semibold">
            JPEG and WebP
          </h2>
          <UFormField
            :label="`Quality: ${quality} %`"
            help="70–80 % is a good balance for photos."
          >
            <USlider
              v-model="quality"
              :min="10"
              :max="95"
              class="pt-3"
            />
          </UFormField>
          <p class="text-sm text-muted">
            Images keep their size and format. Metadata such as GPS location is removed.
          </p>
        </div>
      </div>
      <template #footer>
        <UButton
          icon="i-pixelarticons-collapse"
          :label="jobs.length > 1 ? `Compress ${jobs.length} images` : 'Compress'"
          :loading="busy"
          :disabled="!jobs.length || busy"
          @click="compressAll"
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
            <span class="font-mono text-sm text-muted">
              {{ formatBytes(totals.before) }} → {{ formatBytes(totals.after) }} ({{ saving(totals.before, totals.after) }})
            </span>
            <UButton
              v-if="done.length > 1"
              icon="i-pixelarticons-archive"
              label="Download all (ZIP)"
              size="sm"
              @click="downloadZip"
            />
          </div>
        </div>
      </template>
      <ul class="divide-y divide-default">
        <li
          v-for="job in jobs"
          :key="job.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <button
            type="button"
            class="min-w-0 flex-1 truncate text-left text-sm"
            :class="job.id === compareId ? 'text-primary' : ''"
            :disabled="!job.output"
            @click="compareId = job.id"
          >
            {{ job.file.name }}
          </button>
          <span
            v-if="job.status === 'working'"
            class="text-sm text-muted"
          >Working…</span>
          <span
            v-else-if="job.status === 'error'"
            class="text-sm text-error"
          >{{ job.error }}</span>
          <template v-else-if="job.output">
            <span class="font-mono text-sm text-muted">
              <template v-if="job.output.kept">already optimal, kept</template>
              <template v-else>{{ formatBytes(job.file.size) }} → {{ formatBytes(job.output.blob.size) }} ({{ saving(job.file.size, job.output.blob.size) }})</template>
            </span>
            <UButton
              icon="i-pixelarticons-download"
              size="xs"
              color="neutral"
              variant="outline"
              :aria-label="`Download ${job.file.name}`"
              @click="downloadBlob(job.output.blob, job.file.name)"
            />
          </template>
        </li>
      </ul>
    </UCard>

    <UCard v-if="compared">
      <template #header>
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-semibold">
            Before and after
          </h2>
          <span class="text-sm text-muted">Left: original · right: compressed</span>
        </div>
      </template>
      <div class="relative mx-auto w-fit max-w-full overflow-hidden rounded-md bg-[repeating-conic-gradient(#333_0_25%,#222_0_50%)] bg-[length:16px_16px]">
        <img
          :src="compared.output!.url"
          alt="Compressed"
          class="block max-h-[36rem] max-w-full"
        >
        <img
          :src="compared.url"
          alt="Original"
          class="absolute inset-0 block size-full"
          :style="{ clipPath: `inset(0 ${100 - split}% 0 0)` }"
        >
        <div
          class="pointer-events-none absolute inset-y-0 w-0.5 bg-primary"
          :style="{ left: `${split}%` }"
        />
      </div>
      <USlider
        v-model="split"
        :min="0"
        :max="100"
        class="mt-4"
        aria-label="Position of the comparison line"
      />
    </UCard>
  </div>
</template>
