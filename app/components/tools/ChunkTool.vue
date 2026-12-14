<script setup lang="ts">
import { characterLength, chunkText, type Chunk } from '~/utils/chunk'
import { downloadBlob } from '~/utils/download'
import { loadTokenizer, type Tokenizer } from '~/utils/tokenizer'

// Input stays in memory only and is never stored.
const text = ref('')
const unit = ref<'characters' | 'tokens'>('characters')
const size = ref(1000)
const overlap = ref(100)

const tokenizer = ref<Tokenizer>()
watch(unit, async (value) => {
  if (value === 'tokens' && !tokenizer.value) tokenizer.value = await loadTokenizer('o200k_base')
})

const result = computed<{ chunks: Chunk[], error: string }>(() => {
  if (unit.value === 'tokens' && !tokenizer.value) return { chunks: [], error: '' }
  try {
    const length = unit.value === 'tokens' ? tokenizer.value!.countTokens : characterLength
    return { chunks: chunkText(text.value, { size: size.value, overlap: overlap.value, length }), error: '' }
  } catch (e) {
    return { chunks: [], error: e instanceof Error ? e.message : String(e) }
  }
})

const json = computed(() => JSON.stringify(result.value.chunks.map(c => ({ index: c.index, text: c.text, [unit.value]: c.length })), null, 2))

function download() {
  downloadBlob(new Blob([json.value], { type: 'application/json' }), 'chunks.json')
}

const MAX_SHOWN = 200
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField label="Text">
          <UTextarea
            v-model="text"
            :rows="10"
            autoresize
            :maxrows="24"
            class="w-full"
            placeholder="Paste a long document"
          />
        </UFormField>
        <div class="flex flex-wrap items-end gap-4">
          <UFormField label="Unit">
            <USelect
              v-model="unit"
              :items="[{ label: 'Characters', value: 'characters' }, { label: 'Tokens (o200k_base)', value: 'tokens' }]"
              class="w-52"
            />
          </UFormField>
          <UFormField label="Chunk size">
            <UInputNumber
              v-model="size"
              :min="1"
              :max="1000000"
              class="w-36"
            />
          </UFormField>
          <UFormField label="Overlap">
            <UInputNumber
              v-model="overlap"
              :min="0"
              :max="1000000"
              class="w-36"
            />
          </UFormField>
        </div>
        <p class="text-sm text-dimmed">
          Chunks break at paragraphs first, then at lines, sentences and words. A word is only cut when it is longer than a chunk.
        </p>
      </div>
    </UCard>

    <UAlert
      v-if="result.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot split"
      :description="result.error"
    />
    <UProgress v-else-if="unit === 'tokens' && !tokenizer" />

    <UCard v-else-if="result.chunks.length">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            {{ result.chunks.length }} chunk{{ result.chunks.length === 1 ? '' : 's' }}
          </h2>
          <div class="flex gap-2">
            <CopyButton
              :value="json"
              label="Copy JSON"
            />
            <UButton
              icon="i-pixelarticons-download"
              label="Download JSON"
              color="neutral"
              variant="outline"
              @click="download"
            />
          </div>
        </div>
      </template>
      <ol class="space-y-3">
        <li
          v-for="chunk in result.chunks.slice(0, MAX_SHOWN)"
          :key="chunk.index"
          class="rounded-md border border-default p-3"
        >
          <p class="mb-2 font-mono text-xs text-dimmed">
            #{{ chunk.index + 1 }} · {{ chunk.length.toLocaleString('en') }} {{ unit }}
          </p>
          <p class="text-sm break-words whitespace-pre-wrap">
            {{ chunk.text }}
          </p>
        </li>
      </ol>
      <p
        v-if="result.chunks.length > MAX_SHOWN"
        class="mt-3 text-sm text-dimmed"
      >
        Showing the first {{ MAX_SHOWN }} chunks. The JSON contains all of them.
      </p>
    </UCard>
  </div>
</template>
