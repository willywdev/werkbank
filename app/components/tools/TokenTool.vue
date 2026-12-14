<script setup lang="ts">
import { CONTEXT_WINDOWS, ENCODINGS, loadTokenizer, type EncodingName, type Tokenizer } from '~/utils/tokenizer'

// Input stays in memory only and is never stored.
const text = ref('')
const encoding = ref<EncodingName>('o200k_base')
const showTokens = ref(true)

const tokenizer = ref<Tokenizer>()
const loading = ref(false)
const error = ref('')

async function load(name: EncodingName) {
  loading.value = true
  error.value = ''
  try {
    tokenizer.value = await loadTokenizer(name)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

// Loaded in the browser only, not while prerendering.
onMounted(() => watch(encoding, load, { immediate: true }))

const tokens = computed(() => tokenizer.value ? tokenizer.value.encode(text.value) : [])
const characters = computed(() => [...text.value].length)

const MAX_SHOWN = 2000
const COLORS = ['bg-pink-500/25', 'bg-sky-500/25', 'bg-emerald-500/25', 'bg-amber-500/25', 'bg-violet-500/25']

/** Text of each token; byte-level tokens that split a character show the replacement sign. */
const pieces = computed(() => {
  const t = tokenizer.value
  if (!t || !showTokens.value) return []
  return tokens.value.slice(0, MAX_SHOWN).map((id, i) => ({ id, text: t.decode([id]), color: COLORS[i % COLORS.length] }))
})

function formatWindow(size: number): string {
  return size >= 1_000_000 ? `${size / 1_000_000}M` : `${size / 1000}k`
}

const windows = computed(() => CONTEXT_WINDOWS.map(size => ({
  label: formatWindow(size),
  percent: Math.min(100, (tokens.value.length / size) * 100),
  exact: (tokens.value.length / size) * 100
})))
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
            :maxrows="30"
            class="w-full"
            placeholder="Paste a prompt, a document or code"
          />
        </UFormField>
        <div class="flex flex-wrap items-end gap-4">
          <UFormField label="Encoding">
            <USelect
              v-model="encoding"
              :items="ENCODINGS.map(e => ({ label: e.label, value: e.id }))"
              class="w-72"
            />
          </UFormField>
          <USwitch
            v-model="showTokens"
            label="Show tokens"
          />
        </div>
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="The tokenizer could not be loaded"
      :description="error"
    />
    <UProgress v-else-if="loading" />

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <UCard
        variant="subtle"
        :ui="{ body: 'p-3 sm:p-4' }"
      >
        <p class="text-sm text-muted">
          Tokens
        </p>
        <p class="text-2xl font-semibold tabular-nums">
          {{ tokens.length.toLocaleString('en') }}
        </p>
      </UCard>
      <UCard
        variant="subtle"
        :ui="{ body: 'p-3 sm:p-4' }"
      >
        <p class="text-sm text-muted">
          Characters
        </p>
        <p class="text-2xl font-semibold tabular-nums">
          {{ characters.toLocaleString('en') }}
        </p>
      </UCard>
      <UCard
        variant="subtle"
        :ui="{ body: 'p-3 sm:p-4' }"
      >
        <p class="text-sm text-muted">
          Characters per token
        </p>
        <p class="text-2xl font-semibold tabular-nums">
          {{ tokens.length ? (characters / tokens.length).toFixed(2) : '–' }}
        </p>
      </UCard>
    </div>

    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Context window
        </h2>
      </template>
      <div class="space-y-3">
        <div
          v-for="w in windows"
          :key="w.label"
          class="grid grid-cols-[4rem_1fr_4.5rem] items-center gap-3"
        >
          <span class="font-mono text-sm text-muted">{{ w.label }}</span>
          <UProgress
            :model-value="w.percent"
            :color="w.exact > 100 ? 'error' : w.exact > 80 ? 'warning' : 'primary'"
          />
          <span class="text-right text-sm tabular-nums">{{ w.exact < 0.1 && w.exact > 0 ? '<0.1' : w.exact.toFixed(1) }} %</span>
        </div>
        <p class="text-sm text-dimmed">
          Counts are exact for OpenAI models that use this encoding. Claude, Gemini, Llama and others use their own
          tokenizers, so for them the count is only an estimate.
        </p>
      </div>
    </UCard>

    <UCard v-if="pieces.length">
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Tokens
        </h2>
      </template>
      <p class="font-mono text-sm leading-7 break-words whitespace-pre-wrap">
        <span
          v-for="(piece, i) in pieces"
          :key="i"
          :class="['rounded-sm', piece.color]"
          :title="`Token ${piece.id}`"
        >{{ piece.text }}</span>
      </p>
      <p
        v-if="tokens.length > MAX_SHOWN"
        class="mt-3 text-sm text-dimmed"
      >
        Showing the first {{ MAX_SHOWN.toLocaleString('en') }} of {{ tokens.length.toLocaleString('en') }} tokens.
      </p>
    </UCard>
  </div>
</template>
