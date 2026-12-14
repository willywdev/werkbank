<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { GIF_PRESETS, MAX_FRAMES, framePlan, gifSize, type GifSettings } from '~/utils/gif'
import type { GifWorkerRequest, GifWorkerResponse } from '~/workers/gif.worker'

// The video is only read in this tab; nothing is uploaded.
const MAX_BYTES = 500 * 1024 * 1024
/** Frames sampled across the clip to build the shared palette. */
const PALETTE_SAMPLES = 6

const file = ref<File | null>(null)
const videoUrl = ref('')
const video = ref<HTMLVideoElement>()
const meta = ref<{ duration: number, width: number, height: number }>()
const start = ref(0)
const end = ref(0)
const mode = ref<'original' | 'compressed'>('compressed')
const width = ref(GIF_PRESETS.compressed.maxWidth)
const fps = ref(GIF_PRESETS.compressed.fps)
const colors = ref(GIF_PRESETS.compressed.colors)
const busy = ref(false)
const progress = ref(0)
const error = ref('')
const result = shallowRef<{ blob: Blob, url: string, name: string, width: number, height: number, frames: number }>()
let cancelled = false

function releaseResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = undefined
}

watch(file, (value) => {
  releaseResult()
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  videoUrl.value = ''
  meta.value = undefined
  error.value = ''
  if (!value) return
  if (value.size > MAX_BYTES) {
    error.value = `The file is ${formatBytes(value.size)}; the limit is ${formatBytes(MAX_BYTES)}.`
    return
  }
  videoUrl.value = URL.createObjectURL(value)
})

let worker: Worker | undefined
onBeforeUnmount(() => {
  cancelled = true
  releaseResult()
  if (videoUrl.value) URL.revokeObjectURL(videoUrl.value)
  worker?.terminate()
})

function onLoaded() {
  const el = video.value!
  if (!el.videoWidth || !Number.isFinite(el.duration)) {
    error.value = 'This video has no picture or no known length.'
    return
  }
  meta.value = { duration: el.duration, width: el.videoWidth, height: el.videoHeight }
  start.value = 0
  end.value = Math.min(el.duration, 5)
}
function onVideoError() {
  error.value = 'The browser cannot play this video. MP4 (H.264) and WebM work everywhere; MOV and MKV depend on the browser.'
}

const settings = computed(() => {
  const preset = GIF_PRESETS[mode.value]
  return mode.value === 'original'
    ? { maxWidth: preset.maxWidth, fps: preset.fps, colors: preset.colors }
    : { maxWidth: width.value, fps: fps.value, colors: colors.value }
})
const outputSize = computed(() => meta.value ? gifSize(meta.value.width, meta.value.height, settings.value.maxWidth) : undefined)
const frameCount = computed(() => Math.max(0, Math.round((end.value - start.value) * settings.value.fps)))

function setStartHere() {
  start.value = Math.min(video.value!.currentTime, end.value - 0.1)
}
function setEndHere() {
  end.value = Math.max(video.value!.currentTime, start.value + 0.1)
}

function send(message: GifWorkerRequest, transfer: Transferable[] = []): Promise<GifWorkerResponse> {
  worker ??= new Worker(new URL('../../workers/gif.worker.ts', import.meta.url), { type: 'module' })
  const w = worker
  return new Promise((resolve, reject) => {
    w.onmessage = (event: MessageEvent<GifWorkerResponse>) => event.data.type === 'error' ? reject(new Error(event.data.error)) : resolve(event.data)
    w.onerror = () => reject(new Error('The GIF encoder stopped unexpectedly.'))
    w.postMessage(message, transfer)
  })
}

async function seek(el: HTMLVideoElement, time: number) {
  if (Math.abs(el.currentTime - time) < 0.0005) return
  await new Promise<void>((resolve, reject) => {
    el.addEventListener('seeked', () => resolve(), { once: true })
    el.addEventListener('error', () => reject(new Error('The video could not be read at this point.')), { once: true })
    el.currentTime = time
  })
}

async function create() {
  const el = video.value
  const size = outputSize.value
  if (!el || !size || !file.value) return
  busy.value = true
  cancelled = false
  error.value = ''
  progress.value = 0
  releaseResult()
  el.pause()
  try {
    const plan = framePlan(start.value, end.value, settings.value.fps)
    const canvas = new OffscreenCanvas(size.width, size.height)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    const grab = async (time: number) => {
      await seek(el, time)
      ctx.drawImage(el, 0, 0, size.width, size.height)
      return ctx.getImageData(0, 0, size.width, size.height).data
    }

    const compressed = mode.value === 'compressed'
    const gifSettings: GifSettings = { ...size, colors: settings.value.colors, sharedPalette: compressed, skipUnchanged: compressed }
    let samples: Uint8ClampedArray | undefined
    if (compressed) {
      const picks = Array.from({ length: Math.min(PALETTE_SAMPLES, plan.length) }, (_, i) => plan[Math.floor((i * plan.length) / Math.min(PALETTE_SAMPLES, plan.length))]!.time)
      samples = new Uint8ClampedArray(picks.length * size.width * size.height * 4)
      for (const [i, time] of picks.entries()) samples.set(await grab(time), i * size.width * size.height * 4)
    }
    await send({ type: 'start', settings: gifSettings, samples }, samples ? [samples.buffer] : [])

    for (const [i, frame] of plan.entries()) {
      if (cancelled) throw new Error('Stopped.')
      const rgba = await grab(frame.time)
      await send({ type: 'frame', rgba, delay: frame.delay }, [rgba.buffer])
      progress.value = Math.round(((i + 1) / plan.length) * 100)
    }
    const done = await send({ type: 'finish' })
    if (done.type !== 'done') throw new Error('The GIF could not be finished.')
    const blob = new Blob([done.gif as Uint8Array<ArrayBuffer>], { type: 'image/gif' })
    result.value = {
      blob,
      url: URL.createObjectURL(blob),
      name: `${file.value.name.replace(/\.[a-z0-9]{1,5}$/i, '')}.gif`,
      ...size,
      frames: plan.length
    }
  } catch (e) {
    // A stopped or failed run leaves the worker in an unknown state.
    worker?.terminate()
    worker = undefined
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

const fmt = (seconds: number) => seconds.toFixed(2)
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFileUpload
        v-model="file"
        accept="video/*"
        label="Drop a video here"
        :description="`MP4, WebM or MOV up to ${formatBytes(MAX_BYTES)}. No watermark, no upload.`"
        :file-image="false"
        class="w-full"
      />
    </UCard>

    <UCard v-if="videoUrl">
      <div class="space-y-4">
        <video
          ref="video"
          :src="videoUrl"
          controls
          muted
          playsinline
          preload="auto"
          class="max-h-[28rem] w-full rounded-md bg-black"
          @loadedmetadata="onLoaded"
          @error="onVideoError"
        />
        <template v-if="meta">
          <div class="flex flex-wrap items-end gap-4">
            <UFormField label="Start (s)">
              <UInputNumber
                v-model="start"
                :min="0"
                :max="Math.max(0, end - 0.1)"
                :step="0.1"
                :format-options="{ maximumFractionDigits: 2 }"
                class="w-32"
              />
            </UFormField>
            <UFormField label="End (s)">
              <UInputNumber
                v-model="end"
                :min="start + 0.1"
                :max="meta.duration"
                :step="0.1"
                :format-options="{ maximumFractionDigits: 2 }"
                class="w-32"
              />
            </UFormField>
            <UButton
              icon="i-pixelarticons-flag"
              label="Start here"
              color="neutral"
              variant="outline"
              size="sm"
              @click="setStartHere"
            />
            <UButton
              icon="i-pixelarticons-flag"
              label="End here"
              color="neutral"
              variant="outline"
              size="sm"
              @click="setEndHere"
            />
          </div>
          <p class="text-sm text-muted">
            Video: {{ meta.width }} × {{ meta.height }} px, {{ fmt(meta.duration) }} s. Clip: {{ fmt(end - start) }} s.
          </p>
        </template>
      </div>
    </UCard>

    <UCard v-if="meta">
      <div class="space-y-4">
        <UFormField label="Compression">
          <URadioGroup
            v-model="mode"
            variant="table"
            :items="[
              { label: 'Compressed', value: 'compressed', description: 'Smaller file: fewer colours shared by all frames, only moving parts are stored. Size and frame rate adjustable.' },
              { label: 'Without compression', value: 'original', description: `Best quality: full size (up to ${GIF_PRESETS.original.maxWidth} px wide), ${GIF_PRESETS.original.fps} frames per second, 256 colours per frame. Files get large quickly.` }
            ]"
          />
        </UFormField>
        <div
          v-if="mode === 'compressed'"
          class="grid gap-4 md:grid-cols-3"
        >
          <UFormField :label="`Width: up to ${width} px`">
            <USlider
              v-model="width"
              :min="120"
              :max="1280"
              :step="20"
              class="pt-3"
            />
          </UFormField>
          <UFormField :label="`Frame rate: ${fps} fps`">
            <USlider
              v-model="fps"
              :min="5"
              :max="30"
              class="pt-3"
            />
          </UFormField>
          <UFormField :label="`Colours: ${colors}`">
            <USlider
              v-model="colors"
              :min="16"
              :max="255"
              class="pt-3"
            />
          </UFormField>
        </div>
        <p class="text-sm text-muted">
          Output: {{ outputSize?.width }} × {{ outputSize?.height }} px, {{ frameCount }} frames.
          <span
            v-if="frameCount > MAX_FRAMES"
            class="text-error"
          >At most {{ MAX_FRAMES }} frames: choose a shorter clip or a lower frame rate.</span>
        </p>
      </div>
      <template #footer>
        <div class="flex items-center gap-3">
          <UButton
            icon="i-pixelarticons-movie"
            label="Create GIF"
            :loading="busy"
            :disabled="busy || !frameCount || frameCount > MAX_FRAMES"
            @click="create"
          />
          <UButton
            v-if="busy"
            label="Stop"
            color="neutral"
            variant="ghost"
            @click="cancelled = true"
          />
        </div>
      </template>
    </UCard>

    <UProgress
      v-if="busy"
      :model-value="progress"
    />

    <UCard v-if="result">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span class="font-mono text-sm text-muted">
            {{ result.width }} × {{ result.height }} px · {{ result.frames }} frames · {{ formatBytes(result.blob.size) }}
          </span>
          <UButton
            icon="i-pixelarticons-download"
            label="Download GIF"
            @click="downloadBlob(result.blob, result.name)"
          />
        </div>
      </template>
      <img
        :src="result.url"
        alt="The created GIF"
        class="mx-auto max-h-[32rem] max-w-full"
      >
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
