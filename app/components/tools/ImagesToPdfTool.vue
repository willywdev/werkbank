<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { IMAGE_MAX_FILE_BYTES, IMAGE_MAX_FILES, sniffImageType } from '~/utils/image'
import { jpegOrientation, type Orientation, type PageSizeId, type PdfImage } from '~/utils/imagestopdf'

const files = ref<File[]>([])
const size = ref<PageSizeId>('a4')
const orientation = ref<Orientation>('auto')
const margin = ref(20)
const busy = ref(false)
const error = ref('')

const previews = new Map<File, string>()
function preview(file: File): string {
  let url = previews.get(file)
  if (!url) {
    url = URL.createObjectURL(file)
    previews.set(file, url)
  }
  return url
}
function forget(file: File) {
  const url = previews.get(file)
  if (url) URL.revokeObjectURL(url)
  previews.delete(file)
}
onBeforeUnmount(() => previews.forEach(url => URL.revokeObjectURL(url)))

function add(event: Event) {
  const input = event.target as HTMLInputElement
  const added = [...input.files ?? []]
  input.value = ''
  error.value = ''
  const room = IMAGE_MAX_FILES - files.value.length
  if (added.length > room) error.value = `At most ${IMAGE_MAX_FILES} images; ${added.length - Math.max(0, room)} were skipped.`
  files.value = [...files.value, ...added.slice(0, Math.max(0, room))]
}
function move(index: number, by: number) {
  const list = [...files.value]
  const [item] = list.splice(index, 1)
  list.splice(index + by, 0, item!)
  files.value = list
}
function remove(index: number) {
  const [file] = files.value.splice(index, 1)
  if (file) forget(file)
}

/** JPEG and PNG go into the PDF as they are; everything else, and rotated phone photos, is redrawn first. */
async function prepare(file: File): Promise<PdfImage> {
  if (file.size > IMAGE_MAX_FILE_BYTES) throw new Error(`${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = sniffImageType(bytes.subarray(0, 1024))
  if (!type || type === 'svg') throw new Error(`${file.name} is not a supported image (SVG is not supported here).`)
  if (type === 'png' || (type === 'jpeg' && jpegOrientation(bytes) === 1)) return { bytes, type }
  // createImageBitmap applies the EXIF orientation, so the photo ends up upright.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error(`The browser could not read ${file.name}.`)
  })
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')!
    const photo = type === 'jpeg' || type === 'webp' || type === 'avif' || type === 'heic'
    if (photo) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, bitmap.width, bitmap.height)
    }
    ctx.drawImage(bitmap, 0, 0)
    const blob = await canvas.convertToBlob(photo ? { type: 'image/jpeg', quality: 0.92 } : { type: 'image/png' })
    return { bytes: new Uint8Array(await blob.arrayBuffer()), type: photo ? 'jpeg' : 'png' }
  } finally {
    bitmap.close()
  }
}

async function create() {
  busy.value = true
  error.value = ''
  try {
    const images: PdfImage[] = []
    for (const file of files.value) images.push(await prepare(file))
    const { imagesToPdf } = await import('~/utils/imagestopdf')
    const out = await imagesToPdf(images, { size: size.value, orientation: orientation.value, margin: size.value === 'fit' ? 0 : margin.value })
    const name = files.value.length === 1 ? `${files.value[0]!.name.replace(/\.[a-z0-9]{1,5}$/i, '')}.pdf` : 'images.pdf'
    downloadBlob(new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), name)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UButton
          as="label"
          icon="i-pixelarticons-image-plus"
          color="neutral"
          variant="outline"
        >
          Add images
          <input
            type="file"
            accept="image/*"
            multiple
            class="sr-only"
            @change="add"
          >
        </UButton>
        <p
          v-if="!files.length"
          class="text-sm text-muted"
        >
          JPEG, PNG, WebP, GIF, BMP or AVIF, one page per image. Nothing is uploaded.
        </p>
        <ol
          v-else
          class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
        >
          <li
            v-for="(file, i) in files"
            :key="`${i}-${file.name}`"
            class="space-y-1 rounded-md border border-default p-2"
          >
            <img
              :src="preview(file)"
              :alt="file.name"
              class="h-28 w-full rounded bg-elevated object-contain"
            >
            <p class="truncate text-xs">
              {{ i + 1 }}. {{ file.name }}
            </p>
            <div class="flex justify-between">
              <UButton
                icon="i-pixelarticons-arrow-left"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="i === 0"
                :aria-label="`Move ${file.name} earlier`"
                @click="move(i, -1)"
              />
              <UButton
                icon="i-pixelarticons-close"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="`Remove ${file.name}`"
                @click="remove(i)"
              />
              <UButton
                icon="i-pixelarticons-arrow-right"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="i === files.length - 1"
                :aria-label="`Move ${file.name} later`"
                @click="move(i, 1)"
              />
            </div>
          </li>
        </ol>
      </div>
    </UCard>

    <UCard>
      <div class="flex flex-wrap items-end gap-4">
        <UFormField label="Page size">
          <USelect
            v-model="size"
            :items="[{ label: 'A4', value: 'a4' }, { label: 'US Letter', value: 'letter' }, { label: 'Same as image', value: 'fit' }]"
            class="w-44"
          />
        </UFormField>
        <template v-if="size !== 'fit'">
          <UFormField label="Orientation">
            <USelect
              v-model="orientation"
              :items="[{ label: 'Automatic', value: 'auto' }, { label: 'Portrait', value: 'portrait' }, { label: 'Landscape', value: 'landscape' }]"
              class="w-44"
            />
          </UFormField>
          <UFormField label="Margin">
            <USelect
              v-model="margin"
              :items="[{ label: 'None', value: 0 }, { label: 'Small', value: 20 }, { label: 'Large', value: 50 }]"
              class="w-32"
            />
          </UFormField>
        </template>
      </div>
      <template #footer>
        <UButton
          icon="i-pixelarticons-download"
          :label="files.length > 1 ? `Create PDF with ${files.length} pages` : 'Create PDF'"
          :loading="busy"
          :disabled="!files.length"
          @click="create"
        />
      </template>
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
