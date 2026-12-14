<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { parsePageGroups, parsePageRange, partFilename } from '~/utils/pages'
import type { PageText } from '~/utils/pdftext'
import { createZip } from '~/utils/zip'

// Files are processed in memory only and never uploaded.
const MAX_BYTES = 200 * 1024 * 1024

const mode = ref<'merge' | 'split' | 'rotate' | 'text'>('merge')
const tabs: TabsItem[] = [
  { label: 'Merge', value: 'merge', icon: 'i-pixelarticons-git-merge' },
  { label: 'Split & extract', value: 'split', icon: 'i-pixelarticons-ungroup' },
  { label: 'Rotate', value: 'rotate', icon: 'i-pixelarticons-redo' },
  { label: 'Text', value: 'text', icon: 'i-pixelarticons-text-cursor' }
]

const error = ref('')
const busy = ref(false)
const progress = ref<number>()

async function readPdf(file: File): Promise<Uint8Array> {
  if (file.size > MAX_BYTES) throw new Error(`${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_BYTES)}.`)
  return new Uint8Array(await file.arrayBuffer())
}

async function loadPdf(file: File) {
  const { PDFDocument } = await import('pdf-lib')
  try {
    return await PDFDocument.load(await readPdf(file))
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (/encrypt/i.test(message)) throw new Error(`${file.name} is password protected. Remove the protection first.`, { cause: e })
    throw new Error(`${file.name} could not be read: ${message}`, { cause: e })
  }
}

async function run(task: () => Promise<void>) {
  busy.value = true
  error.value = ''
  progress.value = undefined
  try {
    await task()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

function save(bytes: Uint8Array, name: string) {
  downloadBlob(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), name)
}

// Merge
const mergeFiles = ref<File[]>([])
function addMergeFiles(event: Event) {
  const input = event.target as HTMLInputElement
  mergeFiles.value = [...mergeFiles.value, ...[...input.files ?? []].filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name))]
  input.value = ''
}
function move(index: number, by: number) {
  const list = [...mergeFiles.value]
  const [item] = list.splice(index, 1)
  list.splice(index + by, 0, item!)
  mergeFiles.value = list
}
const merge = () => run(async () => {
  const { PDFDocument } = await import('pdf-lib')
  const out = await PDFDocument.create()
  for (const file of mergeFiles.value) {
    const doc = await loadPdf(file)
    const pages = await out.copyPages(doc, doc.getPageIndices())
    pages.forEach(page => out.addPage(page))
  }
  save(await out.save(), 'merged.pdf')
})

// Single-file modes
const single = ref<File | null>(null)
const pageCount = ref(0)
watch(single, async (file) => {
  pageCount.value = 0
  textPages.value = []
  error.value = ''
  if (!file) return
  await run(async () => {
    pageCount.value = (await loadPdf(file)).getPageCount()
  })
})

const ranges = ref('1-')
const splitMode = ref<'one' | 'each' | 'groups'>('one')
const split = () => run(async () => {
  const { PDFDocument } = await import('pdf-lib')
  const file = single.value!
  const doc = await loadPdf(file)
  const groups = splitMode.value === 'one'
    ? [parsePageRange(ranges.value, pageCount.value)]
    : splitMode.value === 'each'
      ? parsePageRange(ranges.value, pageCount.value).map(page => [page])
      : parsePageGroups(ranges.value, pageCount.value)
  const parts: { name: string, data: Uint8Array }[] = []
  for (const group of groups) {
    const out = await PDFDocument.create()
    const pages = await out.copyPages(doc, group.map(page => page - 1))
    pages.forEach(page => out.addPage(page))
    parts.push({ name: partFilename(file.name, group), data: await out.save() })
  }
  if (parts.length === 1) save(parts[0]!.data, parts[0]!.name)
  else downloadBlob(new Blob([createZip(parts)], { type: 'application/zip' }), `${file.name.replace(/\.pdf$/i, '')}-parts.zip`)
})

const rotatePages = ref('1-')
const angle = ref<90 | 180 | 270>(90)
const rotate = () => run(async () => {
  const { degrees } = await import('pdf-lib')
  const file = single.value!
  const doc = await loadPdf(file)
  for (const n of new Set(parsePageRange(rotatePages.value, pageCount.value))) {
    const page = doc.getPage(n - 1)
    page.setRotation(degrees((page.getRotation().angle + angle.value) % 360))
  }
  save(await doc.save(), file.name.replace(/\.pdf$/i, '') + '-rotated.pdf')
})

const textPages = ref<PageText[]>([])
const fullText = computed(() => textPages.value.map(p => p.text).join('\n\n'))
const extract = () => run(async () => {
  const { extractPdfText } = await import('~/utils/pdftext')
  textPages.value = await extractPdfText(await readPdf(single.value!), (done, total) => {
    progress.value = Math.round((done / total) * 100)
  })
})
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <UCard v-if="mode === 'merge'">
      <div class="space-y-4">
        <UButton
          as="label"
          icon="i-pixelarticons-file-plus"
          color="neutral"
          variant="outline"
        >
          Add PDFs
          <input
            type="file"
            accept="application/pdf,.pdf"
            multiple
            class="sr-only"
            @change="addMergeFiles"
          >
        </UButton>
        <ol
          v-if="mergeFiles.length"
          class="space-y-1"
        >
          <li
            v-for="(file, i) in mergeFiles"
            :key="`${i}-${file.name}`"
            class="flex items-center justify-between gap-2 rounded-md border border-default px-3 py-1.5"
          >
            <span class="truncate text-sm">{{ i + 1 }}. {{ file.name }} <span class="text-dimmed">({{ formatBytes(file.size) }})</span></span>
            <span class="flex shrink-0">
              <UButton
                icon="i-pixelarticons-arrow-up"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="i === 0"
                :aria-label="`Move ${file.name} up`"
                @click="move(i, -1)"
              />
              <UButton
                icon="i-pixelarticons-arrow-down"
                color="neutral"
                variant="ghost"
                size="xs"
                :disabled="i === mergeFiles.length - 1"
                :aria-label="`Move ${file.name} down`"
                @click="move(i, 1)"
              />
              <UButton
                icon="i-pixelarticons-close"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="`Remove ${file.name}`"
                @click="mergeFiles.splice(i, 1)"
              />
            </span>
          </li>
        </ol>
        <UButton
          icon="i-pixelarticons-git-merge"
          label="Merge and download"
          :disabled="mergeFiles.length < 2"
          :loading="busy"
          @click="merge"
        />
      </div>
    </UCard>

    <template v-else>
      <UCard>
        <div class="space-y-4">
          <UFormField
            label="PDF"
            :help="pageCount ? `${pageCount} page${pageCount === 1 ? '' : 's'}` : `Up to ${formatBytes(MAX_BYTES)}. The file never leaves your browser.`"
          >
            <UFileUpload
              v-model="single"
              accept="application/pdf,.pdf"
              label="Drop a PDF here"
              description="or click to choose one"
              :file-image="false"
              class="w-full"
            />
          </UFormField>

          <template v-if="pageCount && mode === 'split'">
            <div class="flex flex-wrap items-end gap-4">
              <UFormField
                label="Pages"
                help="For example 1-3, 5, 8- (8- means to the end)"
              >
                <UInput
                  v-model="ranges"
                  class="w-56 font-mono"
                />
              </UFormField>
              <UFormField label="Output">
                <USelect
                  v-model="splitMode"
                  :items="[
                    { label: 'One PDF with these pages', value: 'one' },
                    { label: 'One PDF per page', value: 'each' },
                    { label: 'One PDF per range', value: 'groups' }
                  ]"
                  class="w-64"
                />
              </UFormField>
            </div>
            <UButton
              icon="i-pixelarticons-download"
              label="Extract and download"
              :loading="busy"
              @click="split"
            />
          </template>

          <template v-else-if="pageCount && mode === 'rotate'">
            <div class="flex flex-wrap items-end gap-4">
              <UFormField
                label="Pages"
                help="For example 2, 4-6 or 1- for all"
              >
                <UInput
                  v-model="rotatePages"
                  class="w-56 font-mono"
                />
              </UFormField>
              <UFormField label="Rotation">
                <USelect
                  v-model="angle"
                  :items="[{ label: '90° clockwise', value: 90 }, { label: '180°', value: 180 }, { label: '90° counter-clockwise', value: 270 }]"
                  class="w-56"
                />
              </UFormField>
            </div>
            <UButton
              icon="i-pixelarticons-download"
              label="Rotate and download"
              :loading="busy"
              @click="rotate"
            />
          </template>

          <template v-else-if="pageCount && mode === 'text'">
            <UButton
              icon="i-pixelarticons-text-cursor"
              label="Extract text"
              :loading="busy"
              @click="extract"
            />
            <p class="text-sm text-dimmed">
              Works for PDFs with a text layer. Scanned pages are images; use the OCR tool for those.
            </p>
          </template>
        </div>
      </UCard>

      <UCard v-if="mode === 'text' && textPages.length">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Text
            </h2>
            <CopyButton :value="fullText" />
          </div>
        </template>
        <p
          v-if="!fullText.trim()"
          class="text-sm text-muted"
        >
          This PDF has no text layer.
        </p>
        <div
          v-else
          class="max-h-[40rem] space-y-4 overflow-auto"
        >
          <section
            v-for="p in textPages"
            :key="p.page"
          >
            <h3 class="mb-1 font-mono text-xs text-dimmed">
              Page {{ p.page }}
            </h3>
            <p class="text-sm whitespace-pre-wrap">
              {{ p.text }}
            </p>
          </section>
        </div>
      </UCard>
    </template>

    <UProgress
      v-if="busy && progress !== undefined"
      :model-value="progress"
    />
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
