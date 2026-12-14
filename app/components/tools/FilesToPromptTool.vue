<script setup lang="ts">
import { bundleFiles, DEFAULT_IGNORES, isIgnored, looksBinary, type SourceFile } from '~/utils/bundle'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { estimateTokens, loadTokenizer, type Tokenizer } from '~/utils/tokenizer'

// Files are read in memory only and never uploaded.
const MAX_FILE_BYTES = 2 * 1024 * 1024
const MAX_TOTAL_BYTES = 50 * 1024 * 1024

interface Entry extends SourceFile {
  size: number
}

const entries = ref<Entry[]>([])
const skipped = ref<{ path: string, reason: string }[]>([])
const ignoreText = ref(DEFAULT_IGNORES.join('\n'))
const includeTree = ref(true)
const busy = ref(false)

const ignores = computed(() => ignoreText.value.split('\n').map(line => line.trim()).filter(Boolean))
const included = computed(() => entries.value.filter(entry => !isIgnored(entry.path, ignores.value)))
const output = computed(() => bundleFiles(included.value, { tree: includeTree.value }))

const tokenizer = ref<Tokenizer>()
onMounted(async () => {
  tokenizer.value = await loadTokenizer('o200k_base')
})
const tokens = computed(() => tokenizer.value ? tokenizer.value.countTokens(output.value) : estimateTokens(output.value))

function pathOf(file: File): string {
  return (file.webkitRelativePath || file.name).replace(/\\/g, '/')
}

async function addFiles(files: File[]) {
  busy.value = true
  const known = new Set(entries.value.map(e => e.path))
  let total = entries.value.reduce((sum, e) => sum + e.size, 0)
  const next: Entry[] = []
  const skips: { path: string, reason: string }[] = []
  for (const file of files) {
    const path = pathOf(file)
    if (known.has(path) || isIgnored(path, ignores.value)) continue
    if (file.size > MAX_FILE_BYTES) {
      skips.push({ path, reason: `larger than ${formatBytes(MAX_FILE_BYTES)}` })
      continue
    }
    if (total + file.size > MAX_TOTAL_BYTES) {
      skips.push({ path, reason: `total limit of ${formatBytes(MAX_TOTAL_BYTES)} reached` })
      continue
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (looksBinary(bytes)) {
      skips.push({ path, reason: 'binary file' })
      continue
    }
    total += file.size
    known.add(path)
    next.push({ path, content: new TextDecoder().decode(bytes), size: file.size })
  }
  entries.value = [...entries.value, ...next]
  skipped.value = [...skipped.value, ...skips]
  busy.value = false
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files) addFiles([...input.files])
  input.value = ''
}

// Dropped folders are walked with the File System entry API.
async function readEntry(entry: FileSystemEntry, files: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
    Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.replace(/^\//, '') })
    files.push(file)
  } else if (entry.isDirectory) {
    if (isIgnored(`${entry.fullPath.replace(/^\//, '')}/x`, ignores.value)) return
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
      if (!batch.length) break
      for (const child of batch) await readEntry(child, files)
    }
  }
}

const dragging = ref(false)
async function onDrop(event: DragEvent) {
  dragging.value = false
  const items = [...(event.dataTransfer?.items ?? [])]
  const files: File[] = []
  for (const item of items) {
    const entry = item.webkitGetAsEntry?.()
    if (entry) await readEntry(entry, files)
    else {
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  await addFiles(files)
}

function remove(path: string) {
  entries.value = entries.value.filter(e => e.path !== path)
}

function clear() {
  entries.value = []
  skipped.value = []
}

function download() {
  downloadBlob(new Blob([output.value], { type: 'text/markdown' }), 'prompt.md')
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <div
          class="flex flex-col items-center gap-3 rounded-md border-2 border-dashed p-8 text-center transition-colors"
          :class="dragging ? 'border-primary bg-primary/5' : 'border-default'"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <UIcon
            name="i-pixelarticons-upload"
            class="size-8 text-muted"
          />
          <p class="text-muted">
            Drop files or folders here
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton
              as="label"
              icon="i-pixelarticons-file-plus"
              color="neutral"
              variant="outline"
            >
              Choose files
              <input
                type="file"
                multiple
                class="sr-only"
                @change="onInput"
              >
            </UButton>
            <UButton
              as="label"
              icon="i-pixelarticons-folder-plus"
              color="neutral"
              variant="outline"
            >
              Choose folder
              <input
                type="file"
                webkitdirectory
                class="sr-only"
                @change="onInput"
              >
            </UButton>
          </div>
          <p class="text-sm text-dimmed">
            Text files up to {{ formatBytes(MAX_FILE_BYTES) }} each. Binary files are skipped. Nothing is uploaded.
          </p>
        </div>

        <UCollapsible>
          <UButton
            label="Ignored paths"
            icon="i-pixelarticons-filter"
            trailing-icon="i-pixelarticons-chevron-down"
            color="neutral"
            variant="ghost"
          />
          <template #content>
            <UFormField
              class="pt-3"
              help="One per line. A trailing / matches a folder anywhere, *.ext matches an extension, anything else a file name."
            >
              <UTextarea
                v-model="ignoreText"
                :rows="6"
                class="w-full font-mono"
              />
            </UFormField>
          </template>
        </UCollapsible>
      </div>
    </UCard>

    <UProgress v-if="busy" />

    <UCard v-if="entries.length">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            {{ included.length }} file{{ included.length === 1 ? '' : 's' }}
          </h2>
          <UButton
            icon="i-pixelarticons-trash"
            label="Remove all"
            color="neutral"
            variant="ghost"
            @click="clear"
          />
        </div>
      </template>
      <ul class="max-h-64 space-y-1 overflow-y-auto font-mono text-sm">
        <li
          v-for="entry in included"
          :key="entry.path"
          class="flex items-center justify-between gap-2"
        >
          <span class="truncate">{{ entry.path }}</span>
          <span class="flex shrink-0 items-center gap-2 text-dimmed">
            {{ formatBytes(entry.size) }}
            <UButton
              icon="i-pixelarticons-close"
              color="neutral"
              variant="ghost"
              size="xs"
              :aria-label="`Remove ${entry.path}`"
              @click="remove(entry.path)"
            />
          </span>
        </li>
      </ul>
      <div
        v-if="skipped.length"
        class="mt-4 text-sm text-dimmed"
      >
        <p class="mb-1">
          Skipped:
        </p>
        <ul class="font-mono">
          <li
            v-for="skip in skipped"
            :key="skip.path"
          >
            {{ skip.path }} ({{ skip.reason }})
          </li>
        </ul>
      </div>
    </UCard>

    <UCard v-if="included.length">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Prompt
            <span class="ml-2 text-sm font-normal text-muted">
              {{ tokenizer ? '' : '≈ ' }}{{ tokens.toLocaleString('en') }} tokens
            </span>
          </h2>
          <div class="flex flex-wrap items-center gap-2">
            <USwitch
              v-model="includeTree"
              label="File tree"
            />
            <CopyButton :value="output" />
            <UButton
              icon="i-pixelarticons-download"
              label="Download .md"
              color="neutral"
              variant="outline"
              @click="download"
            />
          </div>
        </div>
      </template>
      <UTextarea
        :model-value="output"
        readonly
        :rows="16"
        class="w-full font-mono"
        aria-label="Generated prompt"
      />
    </UCard>
  </div>
</template>
