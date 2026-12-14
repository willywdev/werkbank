<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { createIco, htmlSnippet, ICO_SIZES, PNG_ICONS, webManifest } from '~/utils/favicon'
import { formatBytes } from '~/utils/file'
import { IMAGE_MAX_FILE_BYTES } from '~/utils/image'
import { createZip } from '~/utils/zip'

// The image is processed in memory only and never uploaded.
const file = ref<File | null>(null)
const padding = ref(0)
const fillBackground = ref(false)
const background = ref('#ffffff')
const appName = ref('My site')

const image = shallowRef<HTMLImageElement>()
const error = ref('')
let imageUrl = ''

watch(file, async (value) => {
  error.value = ''
  image.value = undefined
  if (imageUrl) URL.revokeObjectURL(imageUrl)
  imageUrl = ''
  if (!value) return
  if (value.size > IMAGE_MAX_FILE_BYTES) {
    error.value = `The file is ${formatBytes(value.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`
    return
  }
  imageUrl = URL.createObjectURL(value)
  const img = new Image()
  img.src = imageUrl
  try {
    await img.decode()
    if (!img.naturalWidth) throw new Error('no size')
    image.value = img
  } catch {
    error.value = 'The browser could not read this image. SVGs need a width and height or a viewBox.'
  }
})
onBeforeUnmount(() => imageUrl && URL.revokeObjectURL(imageUrl))

/** Draws the image centered into a square, keeping its aspect ratio. */
function render(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  // The Apple touch icon is never transparent: iOS would show black corners.
  if (fillBackground.value || size === 180) {
    ctx.fillStyle = background.value
    ctx.fillRect(0, 0, size, size)
  }
  const img = image.value!
  const inner = size * (1 - (2 * padding.value) / 100)
  const scale = Math.min(inner / img.naturalWidth, inner / img.naturalHeight)
  const w = img.naturalWidth * scale
  const h = img.naturalHeight * scale
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h)
  return canvas
}

async function png(size: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>(resolve => render(size).toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The browser could not create a PNG.')
  return new Uint8Array(await blob.arrayBuffer())
}

const previews = ref<{ size: number, url: string }[]>([])
watch([image, padding, fillBackground, background], () => {
  if (!image.value) {
    previews.value = []
    return
  }
  previews.value = [16, 32, 48, 180].map(size => ({ size, url: render(size).toDataURL('image/png') }))
})

const busy = ref(false)
async function download() {
  busy.value = true
  error.value = ''
  try {
    const ico = createIco(await Promise.all(ICO_SIZES.map(async size => ({ size, data: await png(size) }))))
    const entries = [{ name: 'favicon.ico', data: ico as Uint8Array }]
    for (const icon of PNG_ICONS) entries.push({ name: icon.name, data: await png(icon.size) })
    const encoder = new TextEncoder()
    entries.push({ name: 'site.webmanifest', data: encoder.encode(webManifest(appName.value || 'My site', background.value)) })
    entries.push({ name: 'head.html', data: encoder.encode(htmlSnippet() + '\n') })
    downloadBlob(new Blob([createZip(entries)], { type: 'application/zip' }), 'favicons.zip')
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

const snippet = htmlSnippet()
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="Image"
          help="Square images work best, at least 512 × 512 pixels. SVG, PNG, JPEG and WebP."
        >
          <UFileUpload
            v-model="file"
            accept="image/*"
            label="Drop an image here"
            description="or click to choose one"
            class="w-full"
          />
        </UFormField>
        <div class="flex flex-wrap items-end gap-6">
          <UFormField
            :label="`Padding: ${padding} %`"
            class="w-56"
          >
            <USlider
              v-model="padding"
              :min="0"
              :max="30"
            />
          </UFormField>
          <USwitch
            v-model="fillBackground"
            label="Background color"
          />
          <UFormField label="Color">
            <input
              v-model="background"
              type="color"
              class="h-9 w-14 cursor-pointer rounded border border-default bg-transparent"
              aria-label="Background color"
            >
          </UFormField>
          <UFormField label="App name (manifest)">
            <UInput
              v-model="appName"
              class="w-48"
            />
          </UFormField>
        </div>
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot create favicons"
      :description="error"
    />

    <UCard v-if="previews.length">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Preview
          </h2>
          <UButton
            icon="i-pixelarticons-download"
            label="Download ZIP"
            :loading="busy"
            @click="download"
          />
        </div>
      </template>
      <div class="flex flex-wrap items-end gap-6">
        <figure
          v-for="p in previews"
          :key="p.size"
          class="flex flex-col items-center gap-2"
        >
          <img
            :src="p.url"
            :width="Math.min(p.size, 96)"
            :height="Math.min(p.size, 96)"
            :alt="`${p.size} × ${p.size} preview`"
            class="checkerboard rounded-sm"
            :style="p.size <= 48 ? { imageRendering: 'pixelated', width: `${p.size * 2}px`, height: `${p.size * 2}px` } : undefined"
          >
          <figcaption class="font-mono text-xs text-muted">
            {{ p.size }}px
          </figcaption>
        </figure>
      </div>
      <USeparator class="my-4" />
      <p class="mb-2 text-sm text-muted">
        The ZIP contains favicon.ico (16, 32, 48 px), PNG icons, apple-touch-icon.png, site.webmanifest and this snippet for the &lt;head&gt;:
      </p>
      <div class="flex items-start gap-2">
        <pre class="w-full overflow-x-auto font-mono text-sm">{{ snippet }}</pre>
        <CopyButton
          :value="snippet"
          icon-only
        />
      </div>
    </UCard>
  </div>
</template>

<style scoped>
.checkerboard {
  background-image: conic-gradient(#3335 25%, transparent 0 50%, #3335 0 75%, transparent 0);
  background-size: 12px 12px;
}
</style>
