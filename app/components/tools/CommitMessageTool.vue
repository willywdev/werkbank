<script setup lang="ts">
import {
  analyze, buildDiffPrompt, buildDraftPrompt, checkHeader, COMMIT_TYPES, fileFromContent, fitDescription, footer, formatHeader, headerFromModel,
  INPUT_HARD_LIMIT, MODEL_FILE_LIMIT, MODEL_LINE_LIMIT, parseDiff, readInput, ruleHeader, TYPE_LABELS,
  type ChangedFile, type CommitType, type Header, type Language
} from '~/utils/commit'
import { formatBytes } from '~/utils/file'
import {
  LLM_DOWNLOAD_BYTES, LLM_MODEL_ID, LLM_MODEL_NAME, llmBase, modelCached, modelUnsupportedReason,
  type CommitWorkerRequest, type CommitWorkerResponse
} from '~/utils/llm'

// Diffs, files and notes stay in memory only. The model runs on this device.
const diffText = ref('')
const words = ref('')
const dropped = ref<ChangedFile[]>([])
const droppedNames = ref<string[]>([])
const dragging = ref(false)
const fileError = ref('')
const language = ref<Language>('en')

const typeOverride = ref<CommitType>()
const scopeOverride = ref<string>()
const breakingOn = ref<boolean>()

const GIT_COMMAND = 'git diff --staged'

// ------------------------------------------------------------ analysis

const tooLarge = computed(() => diffText.value.length > INPUT_HARD_LIMIT)
const parsed = computed(() => tooLarge.value ? { files: [], note: '' } : readInput(diffText.value))
const files = computed(() => [...parsed.value.files, ...dropped.value])
const note = computed(() => [words.value.trim(), parsed.value.note.trim()].filter(Boolean).join('. '))
const hasInput = computed(() => files.value.length > 0 || note.value.length > 0)
const analysis = computed(() => analyze(files.value, note.value))
/** The diff is too big for the model to see: it needs the user's own words. */
const needsWords = computed(() => (analysis.value.tooBig || tooLarge.value) && !words.value.trim())

// Overrides belong to one input; new input starts from the rules again.
watch([files, note], () => {
  typeOverride.value = undefined
  scopeOverride.value = undefined
  breakingOn.value = undefined
  aiHeader.value = undefined
  aiError.value = ''
})

const type = computed({
  get: () => typeOverride.value ?? aiHeader.value?.type ?? analysis.value.type,
  set: (v) => {
    typeOverride.value = v
  }
})
const scope = computed({
  get: () => scopeOverride.value ?? analysis.value.scope,
  set: (v) => {
    scopeOverride.value = v.trim().toLowerCase().replace(/[^\w./-]+/g, '-')
  }
})
const breaking = computed({
  get: () => breakingOn.value ?? analysis.value.breaking.length > 0,
  set: (v) => {
    breakingOn.value = v
  }
})

const typeItems = COMMIT_TYPES.map(t => ({ label: `${t} · ${TYPE_LABELS[t]}`, value: t }))
const languageItems = [{ label: 'English', value: 'en' }, { label: 'Deutsch', value: 'de' }]

// ------------------------------------------------------------ files

async function addFiles(list: FileList | File[] | null | undefined) {
  fileError.value = ''
  let total = diffText.value.length + dropped.value.reduce((n, f) => n + f.added.join('\n').length, 0)
  for (const file of Array.from(list ?? [])) {
    if (total + file.size > INPUT_HARD_LIMIT) {
      fileError.value = `Skipped ${file.name}: all input together is limited to ${formatBytes(INPUT_HARD_LIMIT)}.`
      continue
    }
    total += file.size
    const bytes = new Uint8Array(await file.arrayBuffer())
    const name = file.webkitRelativePath || file.name
    if (/\.(diff|patch)$/i.test(name)) dropped.value = [...dropped.value, ...parseDiff(new TextDecoder().decode(bytes))]
    else dropped.value = [...dropped.value, fileFromContent(name, bytes)]
    droppedNames.value = [...droppedNames.value, name]
  }
}

function onDrop(event: DragEvent) {
  dragging.value = false
  addFiles(event.dataTransfer?.files)
}

function clearAll() {
  diffText.value = ''
  words.value = ''
  dropped.value = []
  droppedNames.value = []
  fileError.value = ''
}

// ------------------------------------------------------------ model

type ModelState = 'checking' | 'unsupported' | 'idle' | 'loading' | 'ready' | 'error'
const modelState = ref<ModelState>('checking')
const unsupportedReason = ref('')
const cached = ref(false)
const progress = ref({ loaded: 0, total: 0 })
const aiHeader = ref<Header>()
const aiError = ref('')
const generating = ref(false)
const streamed = ref('')

let worker: Worker | undefined
let requestId = 0
const base = computed(() => llmBase(useRuntimeConfig().app.baseURL))

onMounted(async () => {
  const reason = await modelUnsupportedReason(base.value)
  if (reason) {
    unsupportedReason.value = reason
    modelState.value = 'unsupported'
    return
  }
  cached.value = await modelCached(base.value)
  modelState.value = 'idle'
})
onBeforeUnmount(() => worker?.terminate())

function send(message: CommitWorkerRequest) {
  worker!.postMessage(message)
}

function loadModel() {
  modelState.value = 'loading'
  progress.value = { loaded: 0, total: 0 }
  worker ??= new Worker(new URL('../../workers/commit.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<CommitWorkerResponse>) => {
    const m = event.data
    if (m.type === 'progress') {
      progress.value = { loaded: m.loaded, total: m.total }
    } else if (m.type === 'ready') {
      modelState.value = 'ready'
      cached.value = true
      if (hasInput.value && !needsWords.value) generate(false)
    } else if (m.type === 'token' && m.id === requestId) {
      streamed.value = m.text
    } else if (m.type === 'done' && m.id === requestId) {
      generating.value = false
      const header = headerFromModel(m.text, { ...analysis.value, scope: scope.value })
      if (header) aiHeader.value = header
      else aiError.value = 'The model gave no usable answer; the suggestion from the rules is shown.'
    } else if (m.type === 'error') {
      generating.value = false
      if (modelState.value === 'loading') {
        modelState.value = 'error'
        unsupportedReason.value = m.message
      } else if (m.id === requestId) {
        aiError.value = m.message
      }
    }
  }
  worker.onerror = () => {
    modelState.value = 'error'
    unsupportedReason.value = 'The model worker could not be started in this browser.'
  }
  send({ type: 'load', base: base.value, model: LLM_MODEL_ID })
}

function generate(sample: boolean) {
  if (modelState.value !== 'ready' || needsWords.value || !hasInput.value) return
  const a = analysis.value
  const useDraft = a.tooBig || tooLarge.value || !a.files.length
  const messages = useDraft ? buildDraftPrompt(a.files.length ? a : undefined, note.value, language.value) : buildDiffPrompt(a, note.value, language.value)
  requestId++
  aiError.value = ''
  streamed.value = ''
  generating.value = true
  send({ type: 'generate', id: requestId, messages, maxTokens: 48, sample, multiline: false })
}

function stop() {
  send({ type: 'stop' })
}

const loadPercent = computed(() => progress.value.total ? Math.round((progress.value.loaded / progress.value.total) * 100) : 0)

// ------------------------------------------------------------ result

const header = computed(() => {
  const source = aiHeader.value ?? ruleHeader(analysis.value, note.value)
  return fitDescription({ ...source, type: type.value, scope: scope.value, breaking: breaking.value })
})
const headerText = computed(() => formatHeader(header.value))
const message = computed(() => {
  const foot = footer(analysis.value, breaking.value)
  return foot ? `${headerText.value}\n\n${foot}` : headerText.value
})
const checks = computed(() => checkHeader(headerText.value))
const quoted = computed(() => `git commit ${message.value.split('\n\n').map(p => `-m '${p.replace(/'/g, `'\\''`)}'`).join(' ')}`)
const source = computed(() => aiHeader.value ? `Written by ${LLM_MODEL_NAME} on your device` : 'Derived from the rules')

function onKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') generate(false)
}

const capPercent = computed(() => Math.min(100, (analysis.value.relevantLines / MODEL_LINE_LIMIT) * 100))
</script>

<template>
  <div
    class="space-y-6"
    @keydown="onKeydown"
  >
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="Changes"
          :help="`Paste the output of ${GIT_COMMAND}, a patch, or drop the changed files. Lockfiles and build output are ignored.`"
        >
          <div
            class="relative rounded-md transition-shadow"
            :class="dragging ? 'ring-2 ring-primary' : ''"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
          >
            <UTextarea
              v-model="diffText"
              :rows="10"
              autoresize
              :maxrows="24"
              class="w-full"
              :ui="{ base: 'font-mono text-xs' }"
              placeholder="diff --git a/src/cart.ts b/src/cart.ts&#10;…"
              aria-label="Diff or changed files"
            />
          </div>
        </UFormField>

        <div class="flex flex-wrap items-center gap-2">
          <UButton
            as="label"
            icon="i-pixelarticons-file-plus"
            color="neutral"
            variant="outline"
            size="sm"
          >
            Add files or a .patch
            <input
              type="file"
              multiple
              class="sr-only"
              @change="addFiles(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''"
            >
          </UButton>
          <CopyButton
            :value="GIT_COMMAND"
            label="Copy git command"
          />
          <UButton
            v-if="hasInput || droppedNames.length"
            icon="i-pixelarticons-trash"
            label="Clear"
            color="neutral"
            variant="ghost"
            size="sm"
            @click="clearAll"
          />
          <span
            v-for="name in droppedNames"
            :key="name"
            class="keycap"
          >{{ name }}</span>
        </div>

        <UFormField
          label="In your own words"
          :help="needsWords ? undefined : 'Optional. What and why, in any language, e.g. “fixed crash when the cart is empty”. Overrides the guessed type.'"
          :error="needsWords ? 'This change is too big for the model to read. Describe it in a few words and it is turned into a proper commit message.' : undefined"
        >
          <UInput
            v-model="words"
            class="w-full"
            placeholder="login fehler behoben wenn passwort leer"
            :maxlength="600"
          />
        </UFormField>

        <UAlert
          v-if="tooLarge"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-warning-box"
          title="Input too large"
          :description="`The pasted text is over ${formatBytes(INPUT_HARD_LIMIT)} and is not analysed. Paste a smaller diff, or describe the change in your own words.`"
        />
        <UAlert
          v-if="fileError"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-warning-box"
          :description="fileError"
        />
      </div>
    </UCard>

    <!-- Model status: the download is large, so it only starts on request. -->
    <div class="brutal-panel flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <UIcon
        name="i-pixelarticons-cpu"
        class="size-6 shrink-0"
        :class="modelState === 'ready' ? 'text-primary' : 'text-muted'"
      />
      <div class="min-w-0 flex-1 text-sm">
        <p class="font-display font-semibold tracking-wide text-highlighted">
          {{ LLM_MODEL_NAME }} <span class="font-sans font-normal text-dimmed">· local AI model</span>
        </p>
        <p
          v-if="modelState === 'checking'"
          class="text-muted"
        >
          Checking whether this browser can run it…
        </p>
        <p
          v-else-if="modelState === 'unsupported' || modelState === 'error'"
          class="text-muted"
        >
          Rules only: {{ unsupportedReason }}
        </p>
        <p
          v-else-if="modelState === 'idle'"
          class="text-muted"
        >
          {{ cached ? 'Already in your browser cache, starts in a few seconds.' : `One-time download of ${formatBytes(LLM_DOWNLOAD_BYTES)} from this site, then cached. Runs on your GPU, nothing leaves the device.` }}
        </p>
        <p
          v-else-if="modelState === 'loading'"
          class="text-muted tabular-nums"
        >
          {{ progress.total && loadPercent < 100 ? `Downloading ${formatBytes(progress.loaded)} of ${formatBytes(progress.total)}` : 'Starting the model on the GPU…' }}
        </p>
        <p
          v-else
          class="text-muted"
        >
          Ready. The rules pick type and scope, the model writes the description.
        </p>
        <UProgress
          v-if="modelState === 'loading'"
          :model-value="progress.total && loadPercent < 100 ? loadPercent : null"
          size="sm"
          class="mt-2"
        />
      </div>
      <UButton
        v-if="modelState === 'idle'"
        icon="i-pixelarticons-download"
        :label="cached ? 'Start model' : 'Load model'"
        @click="loadModel"
      />
      <UButton
        v-else-if="modelState === 'error'"
        icon="i-pixelarticons-reload"
        label="Try again"
        color="neutral"
        variant="outline"
        @click="loadModel"
      />
    </div>

    <template v-if="hasInput || tooLarge">
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="font-display font-semibold tracking-wide text-highlighted">
              Commit message
            </h2>
            <div class="flex flex-wrap gap-2">
              <template v-if="modelState === 'ready'">
                <UButton
                  v-if="generating"
                  icon="i-pixelarticons-stop"
                  label="Stop"
                  color="neutral"
                  variant="outline"
                  @click="stop"
                />
                <template v-else>
                  <UButton
                    icon="i-pixelarticons-sparkles"
                    :label="aiHeader ? 'Write again' : 'Write with AI'"
                    :disabled="needsWords"
                    @click="generate(false)"
                  />
                  <UButton
                    v-if="aiHeader"
                    icon="i-pixelarticons-reload"
                    label="Other wording"
                    color="neutral"
                    variant="outline"
                    :disabled="needsWords"
                    @click="generate(true)"
                  />
                </template>
              </template>
              <CopyButton :value="message" />
            </div>
          </div>
        </template>

        <div class="space-y-5">
          <div class="commit-output">
            <p
              v-if="generating"
              class="font-mono text-sm text-muted"
            >
              {{ streamed || '…' }}<span class="cursor-block" />
            </p>
            <pre
              v-else
              class="font-mono text-sm whitespace-pre-wrap break-words text-highlighted"
            >{{ message }}</pre>
          </div>
          <p class="-mt-3 text-xs text-dimmed">
            {{ source }}<template v-if="aiError">
              · {{ aiError }}
            </template>
          </p>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <UFormField label="Type">
              <USelect
                v-model="type"
                :items="typeItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Scope">
              <UInput
                v-model="scope"
                placeholder="none"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </UFormField>
            <UFormField label="Description language">
              <USelect
                v-model="language"
                :items="languageItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Breaking change">
              <USwitch
                v-model="breaking"
                :label="breaking ? 'Marked with !' : 'No'"
                class="pt-1.5"
              />
            </UFormField>
          </div>

          <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <li
              v-for="check in checks"
              :key="check.label"
              class="flex items-center gap-1"
              :class="check.ok ? 'text-success' : 'text-warning'"
            >
              <UIcon
                :name="check.ok ? 'i-pixelarticons-check' : 'i-pixelarticons-alert'"
                class="size-3.5"
              />
              {{ check.label }}
            </li>
          </ul>

          <div class="flex flex-wrap items-center gap-2 border-t border-default pt-4">
            <code class="min-w-0 flex-1 truncate font-mono text-xs text-muted">{{ quoted }}</code>
            <CopyButton
              :value="quoted"
              label="Copy as git command"
            />
          </div>
        </div>
      </UCard>

      <UCard
        v-if="files.length"
        variant="subtle"
      >
        <template #header>
          <h2 class="font-display font-semibold tracking-wide text-highlighted">
            What the rules found
          </h2>
        </template>
        <div class="space-y-4 text-sm">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p class="text-dimmed">
                Files
              </p>
              <p class="text-lg font-semibold tabular-nums">
                {{ analysis.relevant.length }}<span
                  v-if="analysis.noise.length"
                  class="text-sm font-normal text-dimmed"
                > + {{ analysis.noise.length }} ignored</span>
              </p>
            </div>
            <div>
              <p class="text-dimmed">
                Lines
              </p>
              <p class="text-lg font-semibold tabular-nums">
                <span class="text-success">+{{ analysis.additions }}</span> <span class="text-error">−{{ analysis.deletions }}</span>
              </p>
            </div>
            <div>
              <p class="text-dimmed">
                Type
              </p>
              <p class="font-mono text-lg font-semibold">
                {{ analysis.type }}
              </p>
            </div>
            <div>
              <p class="text-dimmed">
                Scope
              </p>
              <p class="font-mono text-lg font-semibold">
                {{ analysis.scope || '–' }}
              </p>
            </div>
          </div>
          <p class="text-muted">
            Type {{ analysis.confident ? 'is clear' : 'is a guess' }}: {{ analysis.typeReason }}.
            <template v-if="analysis.breaking.length">
              Removed exports: <code class="font-mono">{{ analysis.breaking.join(', ') }}</code>.
            </template>
          </p>

          <div>
            <div class="mb-1 flex justify-between text-xs text-dimmed">
              <span>Changed lines the model reads</span>
              <span class="tabular-nums">{{ analysis.relevantLines.toLocaleString('en') }} / {{ MODEL_LINE_LIMIT }} lines · {{ analysis.relevant.length }} / {{ MODEL_FILE_LIMIT }} files</span>
            </div>
            <UProgress
              :model-value="capPercent"
              :color="analysis.tooBig ? 'warning' : 'primary'"
              size="sm"
            />
          </div>

          <ul class="max-h-64 space-y-1 overflow-y-auto font-mono text-xs">
            <li
              v-for="f in analysis.relevant"
              :key="f.path"
              class="flex gap-3"
            >
              <span class="w-20 shrink-0 text-dimmed">{{ f.status }}</span>
              <span class="min-w-0 flex-1 truncate">{{ f.oldPath ? `${f.oldPath} → ` : '' }}{{ f.path }}</span>
              <span
                v-if="f.status !== 'provided'"
                class="shrink-0 tabular-nums"
              ><span class="text-success">+{{ f.added.length }}</span> <span class="text-error">−{{ f.removed.length }}</span></span>
            </li>
            <li
              v-for="n in analysis.noise"
              :key="n.path"
              class="flex gap-3 text-dimmed line-through decoration-1"
            >
              <span class="w-20 shrink-0 no-underline">{{ n.reason }}</span>
              <span class="min-w-0 flex-1 truncate">{{ n.path }}</span>
            </li>
          </ul>
        </div>
      </UCard>
    </template>
  </div>
</template>

<style scoped>
.brutal-panel {
  background: var(--ui-bg-muted);
  border: 2px solid var(--ui-border);
  border-radius: 0.5rem;
  box-shadow: var(--shadow-hard);
}

.commit-output {
  min-height: 4.5rem;
  padding: 1rem 1.125rem;
  background: var(--color-ink-950);
  border: 2px solid var(--ui-border-accented);
  border-left: 4px solid var(--ui-primary);
  border-radius: 0.375rem;
  box-shadow: var(--shadow-hard-sm);
}

.cursor-block {
  display: inline-block;
  width: 0.55em;
  height: 1em;
  margin-left: 2px;
  vertical-align: text-bottom;
  background: var(--ui-primary);
  animation: blink 1s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cursor-block {
    animation: none;
  }
}
</style>
