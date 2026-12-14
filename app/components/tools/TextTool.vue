<script setup lang="ts">
import {
  convertCase, removeDuplicateLines, removeEmptyLines, reverseLines, sortLines, textStats, trimLines,
  type CaseStyle
} from '~/utils/text'

const text = ref('')
const history = ref<string[]>([])
const caseSensitive = ref(false)
const trimCompare = ref(true)
const toast = useToast()

const stats = computed(() => textStats(text.value))
const statItems = computed(() => [
  { label: 'Characters', value: stats.value.characters },
  { label: 'Without spaces', value: stats.value.charactersWithoutSpaces },
  { label: 'Words', value: stats.value.words },
  { label: 'Lines', value: stats.value.lines },
  { label: 'Sentences', value: stats.value.sentences },
  { label: 'Paragraphs', value: stats.value.paragraphs },
  { label: 'UTF-8 bytes', value: stats.value.bytes },
  { label: 'Reading time', value: `${stats.value.readingMinutes} min` }
])

function apply(transform: (input: string) => string) {
  const next = transform(text.value)
  if (next === text.value) return
  history.value = [...history.value.slice(-49), text.value]
  text.value = next
}

function undo() {
  const previous = history.value.at(-1)
  if (previous === undefined) return
  history.value = history.value.slice(0, -1)
  text.value = previous
}

const caseActions: { label: string, style: CaseStyle }[] = [
  { label: 'UPPERCASE', style: 'upper' },
  { label: 'lowercase', style: 'lower' },
  { label: 'Title Case', style: 'title' },
  { label: 'Sentence case', style: 'sentence' },
  { label: 'camelCase', style: 'camel' },
  { label: 'PascalCase', style: 'pascal' },
  { label: 'snake_case', style: 'snake' },
  { label: 'kebab-case', style: 'kebab' },
  { label: 'CONSTANT_CASE', style: 'constant' }
]

function dedupe() {
  const result = removeDuplicateLines(text.value, { caseSensitive: caseSensitive.value, trim: trimCompare.value })
  apply(() => result.text)
  toast.add({ title: `${result.removed} duplicate line${result.removed === 1 ? '' : 's'} removed`, color: 'success' })
}

const lineActions = computed(() => [
  { label: 'Sort A → Z', icon: 'i-pixelarticons-sort-alphabetic', run: () => apply(t => sortLines(t, { caseSensitive: caseSensitive.value, trim: trimCompare.value })) },
  { label: 'Sort Z → A', icon: 'i-pixelarticons-arrow-up-z-a', run: () => apply(t => sortLines(t, { caseSensitive: caseSensitive.value, trim: trimCompare.value, descending: true })) },
  { label: 'Remove duplicates', icon: 'i-pixelarticons-copy-x', run: dedupe },
  { label: 'Remove empty lines', icon: 'i-pixelarticons-remove-box', run: () => apply(removeEmptyLines) },
  { label: 'Trim lines', icon: 'i-pixelarticons-scissors', run: () => apply(trimLines) },
  { label: 'Reverse order', icon: 'i-pixelarticons-sort-vertical', run: () => apply(reverseLines) }
])
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField label="Text">
          <UTextarea
            v-model="text"
            :rows="12"
            autoresize
            :maxrows="30"
            class="w-full"
            placeholder="Paste or type your text here"
          />
        </UFormField>
        <div class="flex flex-wrap items-center gap-2">
          <CopyButton :value="text" />
          <UButton
            icon="i-pixelarticons-undo"
            label="Undo"
            color="neutral"
            variant="outline"
            :disabled="history.length === 0"
            @click="undo"
          />
          <UButton
            icon="i-pixelarticons-eraser"
            label="Clear"
            color="neutral"
            variant="ghost"
            :disabled="text === ''"
            @click="apply(() => '')"
          />
        </div>
      </div>
    </UCard>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <UCard
        v-for="item in statItems"
        :key="item.label"
        variant="subtle"
        :ui="{ body: 'p-3 sm:p-4' }"
      >
        <p class="text-sm text-muted">
          {{ item.label }}
        </p>
        <p class="text-2xl font-semibold tabular-nums">
          {{ item.value }}
        </p>
      </UCard>
    </div>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Change case
        </h2>
      </template>
      <div class="flex flex-wrap gap-2">
        <UButton
          v-for="action in caseActions"
          :key="action.style"
          :label="action.label"
          color="neutral"
          variant="outline"
          class="font-mono"
          @click="apply(t => convertCase(t, action.style))"
        />
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          Lines
        </h2>
      </template>
      <div class="space-y-4">
        <div class="flex flex-wrap gap-6">
          <USwitch
            v-model="caseSensitive"
            label="Case-sensitive"
          />
          <USwitch
            v-model="trimCompare"
            label="Ignore leading and trailing spaces"
          />
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="action in lineActions"
            :key="action.label"
            :label="action.label"
            :icon="action.icon"
            color="neutral"
            variant="outline"
            @click="action.run"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>
