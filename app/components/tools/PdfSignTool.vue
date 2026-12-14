<script setup lang="ts">
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { LINE_HEIGHT, type FormField, type Stamp } from '~/utils/pdfsign'

// The PDF is processed in memory only and never uploaded.
const MAX_BYTES = 100 * 1024 * 1024

type Item = Stamp & { id: number, url?: string }
type Tool = 'text' | 'date' | 'check' | 'cross' | 'signature'

const file = ref<File | null>(null)
const bytes = shallowRef<Uint8Array>()
const fields = ref<FormField[]>([])
const values = ref<Record<string, string | boolean>>({})
const flatten = ref(false)
const items = ref<Item[]>([])
const selectedId = ref<number>()
const armed = ref<Tool>()
const pageIndex = ref(0)
const pageCount = ref(0)
const error = ref('')
const busy = ref(false)

let task: PDFDocumentLoadingTask | undefined
let pdf: PDFDocumentProxy | undefined
let nextId = 0

function fail(e: unknown) {
  error.value = e instanceof Error ? e.message : String(e)
}

async function closePdf() {
  renderTask?.cancel()
  await task?.destroy()
  task = undefined
  pdf = undefined
}

watch(file, async (value) => {
  await closePdf()
  for (const item of items.value) if (item.url) URL.revokeObjectURL(item.url)
  items.value = []
  fields.value = []
  values.value = {}
  pageCount.value = 0
  pageIndex.value = 0
  bytes.value = undefined
  error.value = ''
  if (!value) return
  busy.value = true
  try {
    if (value.size > MAX_BYTES) throw new Error(`The file is ${formatBytes(value.size)}; the limit is ${formatBytes(MAX_BYTES)}.`)
    const data = new Uint8Array(await value.arrayBuffer())
    const { loadPdfDocument, listFormFields } = await import('~/utils/pdfsign')
    fields.value = await listFormFields(await loadPdfDocument(data))
    values.value = Object.fromEntries(fields.value.map(f => [f.name, f.value]))
    const { openPdf } = await import('~/utils/pdfjs')
    task = await openPdf(data)
    pdf = await task.promise
    bytes.value = data
    pageCount.value = pdf.numPages
    // The page card only exists once there is a page count.
    await nextTick()
    await renderPage()
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
})
onBeforeUnmount(() => {
  closePdf()
  for (const item of items.value) if (item.url) URL.revokeObjectURL(item.url)
})

// Page view. Item positions are stored in PDF points; `scale` is CSS pixels per point.
const viewport = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const pageSize = ref({ width: 0, height: 0 })
const availableWidth = ref(800)
const scale = computed(() => pageSize.value.width ? Math.min(1.5, availableWidth.value / pageSize.value.width) : 1)
let renderTask: RenderTask | undefined

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry) availableWidth.value = Math.max(200, entry.contentRect.width)
  })
  watch(viewport, (el) => {
    observer?.disconnect()
    if (el) observer?.observe(el)
  }, { immediate: true })
})
onBeforeUnmount(() => observer?.disconnect())

async function renderPage() {
  if (!pdf || !canvas.value) return
  renderTask?.cancel()
  const page = await pdf.getPage(pageIndex.value + 1)
  const base = page.getViewport({ scale: 1 })
  pageSize.value = { width: base.width, height: base.height }
  const ratio = window.devicePixelRatio || 1
  const view = page.getViewport({ scale: scale.value * ratio })
  const el = canvas.value
  el.width = Math.floor(view.width)
  el.height = Math.floor(view.height)
  el.style.width = `${base.width * scale.value}px`
  el.style.height = `${base.height * scale.value}px`
  renderTask = page.render({ canvas: el, viewport: view })
  try {
    await renderTask.promise
  } catch (e) {
    if ((e as Error)?.name !== 'RenderingCancelledException') fail(e)
  }
}
watch([pageIndex, scale], () => renderPage())

const pageItems = computed(() => items.value.filter(item => item.page === pageIndex.value))
const selected = computed(() => items.value.find(item => item.id === selectedId.value))

// Signature
const signature = shallowRef<{ png: Uint8Array, url: string, width: number, height: number }>()
const padOpen = ref(false)

function useSignature(result: { png: Uint8Array, width: number, height: number }) {
  if (signature.value) URL.revokeObjectURL(signature.value.url)
  const url = URL.createObjectURL(new Blob([result.png as Uint8Array<ArrayBuffer>], { type: 'image/png' }))
  signature.value = { ...result, url }
  padOpen.value = false
  armed.value = 'signature'
}

function arm(tool: Tool) {
  if (tool === 'signature' && !signature.value) {
    padOpen.value = true
    return
  }
  armed.value = armed.value === tool ? undefined : tool
}

function today(): string {
  return new Date().toLocaleDateString()
}

function place(event: PointerEvent) {
  if (!armed.value) {
    selectedId.value = undefined
    return
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = (event.clientX - rect.left) / scale.value
  const y = (event.clientY - rect.top) / scale.value
  const page = pageIndex.value
  const id = nextId++
  const tool = armed.value
  let item: Item
  if (tool === 'text' || tool === 'date') {
    const size = 12
    item = { id, kind: 'text', page, x, y: y - size / 2, size, text: tool === 'date' ? today() : 'Text' }
  } else if (tool === 'check' || tool === 'cross') {
    const size = 14
    item = { id, kind: 'mark', page, x: x - size / 2, y: y - size / 2, size, mark: tool }
  } else {
    const sig = signature.value!
    const width = Math.min(160, pageSize.value.width / 2)
    const height = (width * sig.height) / sig.width
    // Every placed signature keeps its own URL so it can be released on its own.
    const url = URL.createObjectURL(new Blob([sig.png as Uint8Array<ArrayBuffer>], { type: 'image/png' }))
    item = { id, kind: 'image', page, x: x - width / 2, y: y - height / 2, width, height, png: sig.png, url }
  }
  items.value.push(item)
  selectedId.value = id
  armed.value = undefined
}

function remove(id: number) {
  const index = items.value.findIndex(item => item.id === id)
  if (index < 0) return
  const [item] = items.value.splice(index, 1)
  if (item?.url) URL.revokeObjectURL(item.url)
  if (selectedId.value === id) selectedId.value = undefined
}

function onKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (target.closest('input, textarea, [contenteditable]')) return
  if ((event.key === 'Delete' || event.key === 'Backspace') && selectedId.value !== undefined) {
    event.preventDefault()
    remove(selectedId.value)
  } else if (event.key === 'Escape') {
    armed.value = undefined
    selectedId.value = undefined
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function itemSize(item: Item): { width: number, height: number } {
  if (item.kind === 'image') return { width: item.width, height: item.height }
  if (item.kind === 'mark') return { width: item.size, height: item.size }
  const lines = item.text.split('\n')
  // Rough width for the bounds check; the box itself sizes to its text.
  return { width: Math.max(...lines.map(l => l.length)) * item.size * 0.55, height: lines.length * item.size * LINE_HEIGHT }
}

function clamp(item: Item) {
  const { width, height } = itemSize(item)
  item.x = Math.min(Math.max(item.x, 0), Math.max(0, pageSize.value.width - width))
  item.y = Math.min(Math.max(item.y, 0), Math.max(0, pageSize.value.height - height))
}

/** Drag to move; the handle in the corner resizes, keeping the aspect ratio. */
function startDrag(event: PointerEvent, item: Item, mode: 'move' | 'resize') {
  if (armed.value) return
  event.stopPropagation()
  event.preventDefault()
  selectedId.value = item.id
  const el = event.currentTarget as HTMLElement
  el.setPointerCapture(event.pointerId)
  const start = { x: event.clientX, y: event.clientY, itemX: item.x, itemY: item.y, ...itemSize(item), size: item.kind === 'image' ? 0 : item.size }
  const move = (e: PointerEvent) => {
    const dx = (e.clientX - start.x) / scale.value
    const dy = (e.clientY - start.y) / scale.value
    if (mode === 'move') {
      item.x = start.itemX + dx
      item.y = start.itemY + dy
      clamp(item)
    } else if (item.kind === 'image') {
      const width = Math.max(20, Math.min(start.width + dx, pageSize.value.width - item.x))
      item.height = (width * start.height) / start.width
      item.width = width
    } else {
      item.size = Math.round(Math.max(6, Math.min(72, start.size * (1 + dy / start.height))))
    }
  }
  const up = () => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
}

function itemStyle(item: Item) {
  const style: Record<string, string> = {
    left: `${item.x * scale.value}px`,
    top: `${item.y * scale.value}px`
  }
  if (item.kind === 'image') {
    style.width = `${item.width * scale.value}px`
    style.height = `${item.height * scale.value}px`
  } else {
    style.fontSize = `${item.size * scale.value}px`
    style.lineHeight = String(item.kind === 'text' ? LINE_HEIGHT : 1)
  }
  return style
}

async function save() {
  if (!bytes.value || !file.value) return
  busy.value = true
  error.value = ''
  try {
    const { stampPdf } = await import('~/utils/pdfsign')
    const stamps: Stamp[] = items.value
      .filter(item => item.kind !== 'text' || item.text.trim())
      .map(({ id: _id, url: _url, ...stamp }) => ({ ...stamp }) as Stamp)
    const changed = Object.fromEntries(fields.value
      .filter(f => !f.readOnly && values.value[f.name] !== f.value)
      .map(f => [f.name, values.value[f.name]!]))
    const out = await stampPdf(bytes.value, stamps, { fields: changed, flatten: flatten.value })
    downloadBlob(new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${file.value.name.replace(/\.pdf$/i, '')}-signed.pdf`)
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

const tools: { id: Tool, label: string, icon: string }[] = [
  { id: 'signature', label: 'Signature', icon: 'i-pixelarticons-pen-square' },
  { id: 'text', label: 'Text', icon: 'i-pixelarticons-text-start-t' },
  { id: 'date', label: 'Date', icon: 'i-pixelarticons-calendar' },
  { id: 'check', label: 'Check', icon: 'i-pixelarticons-check' },
  { id: 'cross', label: 'Cross', icon: 'i-pixelarticons-close' }
]
const editableFields = computed(() => fields.value.filter(f => !f.readOnly))
// Marks are drawn with the ZapfDingbats font in the PDF; these are the same glyphs.
const MARK_GLYPHS = { check: '✔', cross: '✘' } as const
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFormField
        label="PDF"
        :help="pageCount ? `${pageCount} page${pageCount === 1 ? '' : 's'}${fields.length ? `, ${fields.length} form field${fields.length === 1 ? '' : 's'}` : ''}` : `Up to ${formatBytes(MAX_BYTES)}. The file never leaves your browser.`"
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
    </UCard>

    <UCard v-if="pageCount">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1">
            <UButton
              v-for="tool in tools"
              :key="tool.id"
              :icon="tool.icon"
              :label="tool.label"
              size="sm"
              :color="armed === tool.id ? 'primary' : 'neutral'"
              :variant="armed === tool.id ? 'solid' : 'outline'"
              @click="arm(tool.id)"
            />
            <UButton
              v-if="signature"
              icon="i-pixelarticons-pencil"
              size="sm"
              color="neutral"
              variant="ghost"
              label="New signature"
              @click="padOpen = true"
            />
          </div>
          <div class="flex items-center gap-1">
            <UButton
              icon="i-pixelarticons-chevron-left"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Previous page"
              :disabled="pageIndex === 0"
              @click="pageIndex--"
            />
            <span class="font-mono text-sm text-muted">{{ pageIndex + 1 }} / {{ pageCount }}</span>
            <UButton
              icon="i-pixelarticons-chevron-right"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Next page"
              :disabled="pageIndex >= pageCount - 1"
              @click="pageIndex++"
            />
          </div>
        </div>
      </template>

      <p class="mb-3 text-sm text-muted">
        <template v-if="armed">
          Click on the page to place it. <kbd class="font-mono">Esc</kbd> cancels.
        </template>
        <template v-else>
          Choose what to add, then click on the page. Drag to move, use the corner to resize, <kbd class="font-mono">Del</kbd> removes.
        </template>
      </p>

      <div
        v-if="selected && selected.kind === 'text'"
        class="mb-3 flex flex-wrap items-end gap-3"
      >
        <UFormField
          label="Text"
          class="min-w-64 flex-1"
        >
          <UTextarea
            v-model="selected.text"
            :rows="1"
            autoresize
            class="w-full"
          />
        </UFormField>
        <UFormField label="Size (pt)">
          <UInputNumber
            v-model="selected.size"
            :min="6"
            :max="72"
            class="w-28"
          />
        </UFormField>
        <UButton
          icon="i-pixelarticons-trash"
          color="error"
          variant="ghost"
          aria-label="Remove"
          @click="remove(selected.id)"
        />
      </div>

      <div
        ref="viewport"
        class="overflow-x-auto"
      >
        <div
          class="relative mx-auto w-fit select-none bg-white shadow"
          :class="armed ? 'cursor-crosshair' : ''"
        >
          <canvas
            ref="canvas"
            class="block"
          />
          <div
            class="absolute inset-0"
            @pointerdown="place"
          >
            <div
              v-for="item in pageItems"
              :key="item.id"
              class="group absolute cursor-move touch-none text-black outline-1 outline-offset-1"
              :class="item.id === selectedId ? 'outline-dashed outline-primary' : 'hover:outline-dashed hover:outline-primary/50'"
              :style="itemStyle(item)"
              @pointerdown="startDrag($event, item, 'move')"
            >
              <img
                v-if="item.kind === 'image'"
                :src="item.url"
                alt="Signature"
                class="pointer-events-none size-full"
                draggable="false"
              >
              <span
                v-else-if="item.kind === 'mark'"
                class="block"
              >{{ MARK_GLYPHS[item.mark] }}</span>
              <span
                v-else
                class="block whitespace-pre font-[Helvetica,Arial,sans-serif]"
              >{{ item.text || ' ' }}</span>
              <span
                v-if="item.id === selectedId"
                class="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-sm border border-white bg-primary"
                aria-hidden="true"
                @pointerdown="startDrag($event, item, 'resize')"
              />
            </div>
          </div>
        </div>
      </div>
    </UCard>

    <UCard v-if="editableFields.length">
      <template #header>
        <h2 class="font-semibold">
          Form fields
        </h2>
      </template>
      <div class="grid gap-4 md:grid-cols-2">
        <template
          v-for="field in editableFields"
          :key="field.name"
        >
          <UCheckbox
            v-if="field.kind === 'checkbox'"
            v-model="values[field.name] as boolean"
            :label="field.name"
            class="self-end"
          />
          <UFormField
            v-else
            :label="field.name"
          >
            <UTextarea
              v-if="field.kind === 'text' && field.multiline"
              v-model="values[field.name] as string"
              :rows="2"
              autoresize
              class="w-full"
            />
            <UInput
              v-else-if="field.kind === 'text'"
              v-model="values[field.name] as string"
              class="w-full"
            />
            <USelect
              v-else
              v-model="values[field.name] as string"
              :items="field.options"
              class="w-full"
            />
          </UFormField>
        </template>
      </div>
    </UCard>

    <UCard v-if="pageCount">
      <div class="flex flex-wrap items-center gap-4">
        <UButton
          icon="i-pixelarticons-download"
          label="Save PDF"
          :loading="busy"
          @click="save"
        />
        <USwitch
          v-if="fields.length"
          v-model="flatten"
          label="Lock form fields (flatten)"
        />
        <span class="text-sm text-muted">
          {{ items.length }} item{{ items.length === 1 ? '' : 's' }} placed
        </span>
      </div>
      <p class="mt-3 text-sm text-dimmed">
        This adds a visible signature, like signing a printout. It is not a certificate-based digital signature.
      </p>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Something went wrong"
      :description="error"
    />

    <UModal
      v-model:open="padOpen"
      title="Your signature"
      description="Draw it with the mouse, a finger or a pen, or use a picture of it."
    >
      <template #body>
        <SignaturePad
          @done="useSignature"
          @cancel="padOpen = false"
        />
      </template>
    </UModal>
  </div>
</template>
