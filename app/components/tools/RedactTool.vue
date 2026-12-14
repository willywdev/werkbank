<script setup lang="ts">
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { PDF_DPI, applyBoxes, boxFromPoints, type RedactBox, type RasterPage, type RedactMode } from '~/utils/redact'

// Files are processed in memory only and never uploaded.
const MAX_BYTES = 100 * 1024 * 1024
const ACCEPT = 'application/pdf,.pdf,image/png,image/jpeg,image/webp,image/gif,image/bmp'

const file = ref<File | null>(null)
const mode = ref<RedactMode>('redact')
const strength = ref(1.5)
const boxes = ref<RedactBox[][]>([])
const pageIndex = ref(0)
const pageCount = ref(0)
const busy = ref(false)
const progress = ref<number>()
const error = ref('')

let task: PDFDocumentLoadingTask | undefined
let pdf: PDFDocumentProxy | undefined
let bitmap: ImageBitmap | undefined
/** The untouched current page at full resolution; the visible canvas is drawn from it. */
const base = shallowRef<HTMLCanvasElement>()
const canvas = ref<HTMLCanvasElement>()

const modeItems = [
  { label: 'Redact', value: 'redact', description: 'Black boxes. Safe for text, numbers and anything confidential.' },
  { label: 'Pixelate', value: 'pixelate', description: 'Looks good. For faces, plates and backgrounds, not for text.' }
]

function fail(e: unknown) {
  error.value = e instanceof Error ? e.message : String(e)
}

async function closeFile() {
  await task?.destroy()
  task = undefined
  pdf = undefined
  bitmap?.close()
  bitmap = undefined
  base.value = undefined
}

watch(file, async (value) => {
  await closeFile()
  boxes.value = []
  pageIndex.value = 0
  pageCount.value = 0
  error.value = ''
  if (!value) return
  busy.value = true
  try {
    if (value.size > MAX_BYTES) throw new Error(`The file is ${formatBytes(value.size)}; the limit is ${formatBytes(MAX_BYTES)}.`)
    if (isPdf(value)) {
      const { openPdf } = await import('~/utils/pdfjs')
      task = await openPdf(new Uint8Array(await value.arrayBuffer()))
      pdf = await task.promise
      pageCount.value = pdf.numPages
    } else {
      bitmap = await createImageBitmap(value, { imageOrientation: 'from-image' }).catch(() => {
        throw new Error('This is not an image the browser can read. Use PNG, JPEG, WebP, GIF, BMP or PDF.')
      })
      pageCount.value = 1
    }
    boxes.value = Array.from({ length: pageCount.value }, () => [])
    await showPage()
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
})
onBeforeUnmount(closeFile)

function isPdf(value: File): boolean {
  return value.type === 'application/pdf' || /\.pdf$/i.test(value.name)
}

async function renderPdfPage(page: PDFPageProxy): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale: PDF_DPI / 72 })
  const el = document.createElement('canvas')
  el.width = Math.ceil(viewport.width)
  el.height = Math.ceil(viewport.height)
  const ctx = el.getContext('2d')!
  // White paper underneath, like a printout; transparent areas would turn black in JPEG.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, el.width, el.height)
  await page.render({ canvas: el, viewport }).promise
  return el
}

function renderImage(): HTMLCanvasElement {
  const el = document.createElement('canvas')
  el.width = bitmap!.width
  el.height = bitmap!.height
  el.getContext('2d')!.drawImage(bitmap!, 0, 0)
  return el
}

async function showPage() {
  if (pdf) base.value = await renderPdfPage(await pdf.getPage(pageIndex.value + 1))
  else if (bitmap) base.value = renderImage()
  await nextTick()
  paint()
}
watch(pageIndex, () => showPage().catch(fail))

/** Draws the current page with its boxes applied, exactly as it will be saved. */
function paint() {
  const source = base.value
  const el = canvas.value
  if (!source || !el) return
  el.width = source.width
  el.height = source.height
  const ctx = el.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0)
  const current = boxes.value[pageIndex.value] ?? []
  if (!current.length) return
  const pixels = ctx.getImageData(0, 0, el.width, el.height)
  applyBoxes(pixels, current, mode.value, strength.value)
  ctx.putImageData(pixels, 0, 0)
}
watch([mode, strength, boxes], paint, { deep: true })

// Drawing boxes: drag on the page. Coordinates are relative to the page (0–1).
const draft = ref<RedactBox>()

function relative(event: PointerEvent, el: HTMLElement): [number, number] {
  const rect = el.getBoundingClientRect()
  return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]
}

function startBox(event: PointerEvent) {
  if (event.button !== 0) return
  const el = event.currentTarget as HTMLElement
  el.setPointerCapture(event.pointerId)
  const [ax, ay] = relative(event, el)
  draft.value = boxFromPoints(ax, ay, ax, ay)
  const move = (e: PointerEvent) => {
    const [bx, by] = relative(e, el)
    draft.value = boxFromPoints(ax, ay, bx, by)
  }
  const up = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    const box = draft.value
    draft.value = undefined
    const rect = el.getBoundingClientRect()
    // A click without dragging is not a box.
    if (box && box.width * rect.width >= 4 && box.height * rect.height >= 4) boxes.value[pageIndex.value]!.push(box)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
}

function removeBox(index: number) {
  boxes.value[pageIndex.value]!.splice(index, 1)
}

function clearPage() {
  boxes.value[pageIndex.value] = []
}

function boxStyle(box: RedactBox) {
  return { left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }
}

const total = computed(() => boxes.value.reduce((sum, page) => sum + page.length, 0))

function toBlob(el: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => el.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The browser could not encode the image.'))), type, quality))
}

/** Renders a page or the image, applies its boxes and returns the finished canvas. */
async function finishedPage(index: number): Promise<HTMLCanvasElement> {
  const el = pdf ? await renderPdfPage(await pdf.getPage(index + 1)) : renderImage()
  const ctx = el.getContext('2d')!
  const pixels = ctx.getImageData(0, 0, el.width, el.height)
  applyBoxes(pixels, boxes.value[index] ?? [], mode.value, strength.value)
  ctx.putImageData(pixels, 0, 0)
  return el
}

async function save() {
  const input = file.value
  if (!input) return
  busy.value = true
  error.value = ''
  progress.value = undefined
  const suffix = mode.value === 'redact' ? 'redacted' : 'pixelated'
  const stem = input.name.replace(/\.[^.]+$/, '')
  try {
    if (pdf) {
      const pages: RasterPage[] = []
      for (let i = 0; i < pageCount.value; i++) {
        const page = await pdf.getPage(i + 1)
        const size = page.getViewport({ scale: 1 })
        const el = await finishedPage(i)
        const blob = await toBlob(el, 'image/jpeg', 0.9)
        pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), type: 'jpeg', widthPt: size.width, heightPt: size.height })
        el.width = 0
        progress.value = Math.round(((i + 1) / pageCount.value) * 100)
      }
      const { rasterPagesToPdf } = await import('~/utils/redact')
      const out = await rasterPagesToPdf(pages)
      downloadBlob(new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${stem}-${suffix}.pdf`)
    } else {
      // JPEG and WebP stay in their format; everything else becomes a lossless PNG.
      const type = input.type === 'image/jpeg' || input.type === 'image/webp' ? input.type : 'image/png'
      const blob = await toBlob(await finishedPage(0), type, 0.92)
      downloadBlob(blob, `${stem}-${suffix}.${type.split('/')[1]!.replace('jpeg', 'jpg')}`)
    }
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="PDF or image"
          :help="`Up to ${formatBytes(MAX_BYTES)}. The file never leaves your browser.`"
        >
          <UFileUpload
            v-model="file"
            :accept="ACCEPT"
            label="Drop a PDF or an image here"
            description="PDF, PNG, JPEG, WebP, GIF or BMP"
            :file-image="false"
            class="w-full"
          />
        </UFormField>
        <UFormField label="Mode">
          <URadioGroup
            v-model="mode"
            :items="modeItems"
            variant="table"
            orientation="horizontal"
          />
        </UFormField>
        <UFormField
          v-if="mode === 'pixelate'"
          label="Block size"
          :help="`${strength} % of the longer side`"
        >
          <USlider
            v-model="strength"
            :min="0.5"
            :max="5"
            :step="0.5"
            class="max-w-sm"
          />
        </UFormField>
        <UAlert
          v-if="mode === 'pixelate'"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-alert"
          title="Pixelated text can often be read again"
          description="Use Redact for passwords, names, account numbers and anything else that must stay secret."
        />
      </div>
    </UCard>

    <UCard v-if="pageCount">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-sm text-muted">
            Drag over the areas to {{ mode === 'redact' ? 'black out' : 'pixelate' }}. The preview shows exactly what will be saved.
          </p>
          <div class="flex items-center gap-1">
            <UButton
              icon="i-pixelarticons-trash"
              label="Clear page"
              color="neutral"
              variant="ghost"
              size="sm"
              :disabled="!boxes[pageIndex]?.length"
              @click="clearPage"
            />
            <template v-if="pageCount > 1">
              <UButton
                icon="i-pixelarticons-chevron-left"
                color="neutral"
                variant="ghost"
                size="sm"
                aria-label="Previous page"
                :disabled="pageIndex === 0 || busy"
                @click="pageIndex--"
              />
              <span class="font-mono text-sm text-muted">{{ pageIndex + 1 }} / {{ pageCount }}</span>
              <UButton
                icon="i-pixelarticons-chevron-right"
                color="neutral"
                variant="ghost"
                size="sm"
                aria-label="Next page"
                :disabled="pageIndex >= pageCount - 1 || busy"
                @click="pageIndex++"
              />
            </template>
          </div>
        </div>
      </template>

      <div class="relative mx-auto w-fit max-w-full select-none bg-white shadow">
        <canvas
          ref="canvas"
          class="block h-auto max-h-[80vh] max-w-full"
        />
        <div
          class="absolute inset-0 cursor-crosshair touch-none"
          @pointerdown="startBox"
        >
          <div
            v-for="(box, index) in boxes[pageIndex]"
            :key="index"
            class="group absolute outline-1 outline-primary outline-dashed"
            :style="boxStyle(box)"
          >
            <button
              type="button"
              class="absolute -top-2.5 -right-2.5 hidden size-5 items-center justify-center rounded-sm bg-primary text-xs text-inverted group-hover:flex"
              aria-label="Remove box"
              @pointerdown.stop
              @click="removeBox(index)"
            >
              ×
            </button>
          </div>
          <div
            v-if="draft"
            class="absolute bg-primary/25 outline-1 outline-primary"
            :style="boxStyle(draft)"
          />
        </div>
      </div>
    </UCard>

    <UCard v-if="pageCount">
      <div class="flex flex-wrap items-center gap-4">
        <UButton
          icon="i-pixelarticons-download"
          :label="mode === 'redact' ? 'Save redacted file' : 'Save pixelated file'"
          :loading="busy"
          :disabled="!total"
          @click="save"
        />
        <span class="text-sm text-muted">
          {{ total }} area{{ total === 1 ? '' : 's' }}<template v-if="pageCount > 1"> on {{ boxes.filter(p => p.length).length }} of {{ pageCount }} pages</template>
        </span>
      </div>
      <UProgress
        v-if="busy && progress !== undefined"
        :model-value="progress"
        class="mt-4"
      />
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Something went wrong"
      :description="error"
    />

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Pixelate or redact: what is the difference?
        </h2>
      </template>
      <div class="grid gap-6 text-sm text-muted md:grid-cols-2">
        <div class="space-y-2">
          <h3 class="font-semibold text-highlighted">
            Pixelate: for the look
          </h3>
          <p>
            Each block of the area takes the average colour of its pixels. Faces, licence plates or a messy desk become
            unrecognisable, and the picture still looks calm.
          </p>
          <p>
            It is <strong class="text-highlighted">not safe for text</strong>. A font, its size and its position give a limited set of
            possible blocks. Programs try every candidate until the blocks match, and have recovered passwords and names from
            pixelated screenshots this way. Small blocks make it easier, large ones harder, never impossible.
          </p>
        </div>
        <div class="space-y-2">
          <h3 class="font-semibold text-highlighted">
            Redact: for secrets
          </h3>
          <p>
            Every pixel inside the box becomes pure black. Nothing of the original remains in it, so there is nothing to compute back.
            The box is widened to whole pixels, so no half-covered edge of a letter stays visible.
          </p>
          <p>
            Many redactions fail because a black rectangle is only drawn <em>on top</em> of the text, which stays in the file and can be
            copied out. This tool never edits the original file. It builds a new one from the finished picture of each page.
          </p>
        </div>
      </div>
      <div class="mt-6 space-y-2 text-sm text-muted">
        <h3 class="font-semibold text-highlighted">
          What the saved file no longer contains (both modes)
        </h3>
        <ul class="list-disc space-y-1 pl-5">
          <li>PDF: the text layer, fonts, hidden or white text, text behind pictures, comments, form data, links, attachments, scripts, bookmarks, metadata and earlier versions of the document. Every page is a picture at {{ PDF_DPI }} dpi in the original page size.</li>
          <li>Images: EXIF data with GPS position, camera and date, embedded preview thumbnails (which can still show the unedited picture) and leftover data after the end of the image from cropping bugs in some screenshot apps.</li>
        </ul>
        <h3 class="pt-2 font-semibold text-highlighted">
          What you still need to check
        </h3>
        <ul class="list-disc space-y-1 pl-5">
          <li>The size of a box can hint at the length of a word. Make boxes a little larger than the text, ideally the same size for similar items.</li>
          <li>Only the boxes are changed. The same name may appear elsewhere, on another page or in a header. Check every page.</li>
          <li>The new PDF has no selectable text and is usually larger. Keep the original for yourself, share only the redacted copy.</li>
        </ul>
      </div>
    </UCard>
  </div>
</template>
