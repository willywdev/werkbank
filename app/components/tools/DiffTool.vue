<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { diffLines, diffStats, diffWords, formatUnified } from '~/utils/diff'

const original = ref('The quick brown fox\njumps over\nthe lazy dog.')
const changed = ref('The quick red fox\njumps over\nthe lazy dog\nand runs away.')
const ignoreWhitespace = ref(false)
const ignoreCase = ref(false)

const view = ref<'lines' | 'words'>('lines')
const views: TabsItem[] = [
  { label: 'Lines', value: 'lines', icon: 'i-pixelarticons-list' },
  { label: 'Words', value: 'words', icon: 'i-pixelarticons-text-align-left' }
]

const result = computed(() => {
  const options = { ignoreWhitespace: ignoreWhitespace.value, ignoreCase: ignoreCase.value }
  try {
    if (view.value === 'lines') {
      const lines = diffLines(original.value, changed.value, options)
      return { lines, stats: diffStats(lines), unified: formatUnified(lines) }
    }
    const words = diffWords(original.value, changed.value, options)
    return { words, stats: diffStats(words) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const identical = computed(() => result.value.stats && result.value.stats.additions === 0 && result.value.stats.deletions === 0)

const lineClass = {
  equal: '',
  insert: 'bg-success/10 text-success',
  delete: 'bg-error/10 text-error'
} as const
const marker = { equal: ' ', insert: '+', delete: '−' } as const
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="grid gap-6 lg:grid-cols-2">
        <UFormField label="Original">
          <UTextarea
            v-model="original"
            :rows="8"
            autoresize
            :maxrows="20"
            class="w-full font-mono"
            spellcheck="false"
          />
        </UFormField>
        <UFormField label="Changed">
          <UTextarea
            v-model="changed"
            :rows="8"
            autoresize
            :maxrows="20"
            class="w-full font-mono"
            spellcheck="false"
          />
        </UFormField>
      </div>
      <template #footer>
        <div class="flex flex-wrap gap-6">
          <USwitch
            v-model="ignoreWhitespace"
            label="Ignore whitespace"
          />
          <USwitch
            v-model="ignoreCase"
            label="Ignore case"
          />
        </div>
      </template>
    </UCard>

    <UTabs
      v-model="view"
      :items="views"
      :content="false"
    />

    <UAlert
      v-if="result.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot compare"
      :description="result.error"
    />

    <UCard v-else>
      <template #header>
        <div class="flex flex-wrap items-center gap-2">
          <UBadge
            color="success"
            variant="soft"
            :label="`+${result.stats!.additions}`"
          />
          <UBadge
            color="error"
            variant="soft"
            :label="`−${result.stats!.deletions}`"
          />
          <UBadge
            v-if="identical"
            color="neutral"
            variant="soft"
            label="No differences"
          />
          <CopyButton
            v-if="result.unified"
            :value="result.unified"
            label="Copy diff"
            class="ms-auto"
          />
        </div>
      </template>

      <div
        v-if="result.lines"
        class="overflow-x-auto font-mono text-sm"
      >
        <div
          v-for="(line, i) in result.lines"
          :key="i"
          :class="lineClass[line.type]"
          class="grid grid-cols-[3rem_3rem_1.5rem_1fr] whitespace-pre"
        >
          <span class="pe-2 text-end text-dimmed select-none">{{ line.oldLine ?? '' }}</span>
          <span class="pe-2 text-end text-dimmed select-none">{{ line.newLine ?? '' }}</span>
          <span
            class="select-none"
            aria-hidden="true"
          >{{ marker[line.type] }}</span>
          <span>{{ line.text || ' ' }}</span>
        </div>
        <p
          v-if="!result.lines.length"
          class="text-muted"
        >
          Both inputs are empty.
        </p>
      </div>

      <p
        v-else-if="result.words"
        class="font-mono text-sm break-words whitespace-pre-wrap"
      >
        <template
          v-for="(segment, i) in result.words"
          :key="i"
        >
          <ins
            v-if="segment.type === 'insert'"
            class="bg-success/15 text-success no-underline"
          >{{ segment.text }}</ins>
          <del
            v-else-if="segment.type === 'delete'"
            class="bg-error/15 text-error"
          >{{ segment.text }}</del>
          <template v-else>
            {{ segment.text }}
          </template>
        </template>
      </p>
    </UCard>
  </div>
</template>
