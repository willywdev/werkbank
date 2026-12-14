<script setup lang="ts">
import { MODEL_SIZE, maskToRgba, toInputTensor, type BgRequest, type BgResponse } from '~/utils/bgremove'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { IMAGE_MAX_FILE_BYTES, IMAGE_MAX_PIXELS } from '~/utils/image'

const file = ref<File | null>(null)
const status = ref('')
const error = ref('')
const busy = ref(false)
const fill = ref(false)
const background = ref('#ffffff')
const result = shallowRef<{ blob: Blob, url: string, name: string }>()
const original = ref('')

// Decoded input and mask are kept so a background colour can be changed without running the model again.
let source: ImageBitmap | undefined
let mask: OffscreenCanvas | undefined
let worker: Worker | undefined
let modelLoaded = false

function reset() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  if (original.value) URL.revokeObjectURL(original.value)
  result.value = undefined
  original.value = ''
  source?.close()
  source = undefined
  mask = undefined
}
onBeforeUnmount(() => {
  reset()
  worker?.terminate()
})

function predict(input: Float32Array): Promise<Float32Array> {
  worker ??= new Worker(new URL('../../workers/bgremove.worker.ts', import.meta.url), { type: 'module' })
  const w = worker
  return new Promise((resolve, reject) => {
    w.onmessage = (event: MessageEvent<BgResponse>) => 'mask' in event.data ? resolve(event.data.mask) : reject(new Error(event.data.error))
    w.onerror = () => reject(new Error('The model could not be started in this browser.'))
    w.postMessage({ input } satisfies BgRequest, [input.buffer])
  })
}

watch(file, async (value) => {
  reset()
  error.value = ''
  if (!value) return
  busy.value = true
  try {
    if (value.size > IMAGE_MAX_FILE_BYTES) throw new Error(`The file is ${formatBytes(value.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
    source = await createImageBitmap(value).catch(() => {
      throw new Error('The browser could not decode this image.')
    })
    if (source.width * source.height > IMAGE_MAX_PIXELS) throw new Error(`The image has more than ${IMAGE_MAX_PIXELS / 1e6} megapixels.`)
    original.value = URL.createObjectURL(value)

    const small = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE)
    const smallCtx = small.getContext('2d', { willReadFrequently: true })!
    smallCtx.drawImage(source, 0, 0, MODEL_SIZE, MODEL_SIZE)
    status.value = modelLoaded ? 'Finding the subject…' : 'Loading the model (about 20 MB, only the first time) and finding the subject…'
    const prediction = await predict(toInputTensor(smallCtx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data))
    modelLoaded = true
    smallCtx.putImageData(new ImageData(maskToRgba(prediction) as Uint8ClampedArray<ArrayBuffer>, MODEL_SIZE, MODEL_SIZE), 0, 0)
    mask = small
    await compose()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
    status.value = ''
  }
})

/** Original pixels with the mask, scaled smoothly to full size, as alpha; optionally on a colour. */
async function compose() {
  if (!source || !mask || !file.value) return
  const canvas = new OffscreenCanvas(source.width, source.height)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(source, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(mask, 0, 0, source.width, source.height)
  if (fill.value) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = background.value
    ctx.fillRect(0, 0, source.width, source.height)
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' })
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = { blob, url: URL.createObjectURL(blob), name: `${file.value.name.replace(/\.[a-z0-9]{1,5}$/i, '')}-cutout.png` }
}
watch([fill, background], () => compose().catch((e) => {
  error.value = e instanceof Error ? e.message : String(e)
}))
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFileUpload
          v-model="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp"
          label="Drop a photo here"
          :description="`JPEG, PNG or WebP up to ${formatBytes(IMAGE_MAX_FILE_BYTES)}. Full resolution, no credits, nothing is uploaded.`"
          :file-image="false"
          class="w-full"
        />
        <p class="text-sm text-muted">
          A small AI model runs in your browser and cuts out the main subject: people, animals, products. Fine details such as hair or
          fur may come out softer than with paid services.
        </p>
      </div>
    </UCard>

    <div
      v-if="busy"
      class="flex items-center gap-2 text-sm text-muted"
    >
      <UIcon
        name="i-pixelarticons-loader"
        class="size-4 animate-spin"
      />
      {{ status || 'Reading the image…' }}
    </div>

    <UCard v-if="result">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-3">
            <USwitch
              v-model="fill"
              label="Background colour"
            />
            <input
              v-if="fill"
              v-model="background"
              type="color"
              aria-label="Background colour"
              class="h-8 w-12 cursor-pointer rounded border border-default bg-transparent"
            >
          </div>
          <UButton
            icon="i-pixelarticons-download"
            :label="`Download PNG (${formatBytes(result.blob.size)})`"
            @click="downloadBlob(result.blob, result.name)"
          />
        </div>
      </template>
      <div class="grid gap-4 md:grid-cols-2">
        <figure class="space-y-1">
          <img
            :src="original"
            alt="Original"
            class="max-h-[32rem] w-full rounded-md object-contain"
          >
          <figcaption class="text-center text-xs text-dimmed">
            Original
          </figcaption>
        </figure>
        <figure class="space-y-1">
          <img
            :src="result.url"
            alt="Without background"
            class="max-h-[32rem] w-full rounded-md bg-[repeating-conic-gradient(#3f3f46_0_25%,#27272a_0_50%)] bg-[length:16px_16px] object-contain"
          >
          <figcaption class="text-center text-xs text-dimmed">
            Without background
          </figcaption>
        </figure>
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
