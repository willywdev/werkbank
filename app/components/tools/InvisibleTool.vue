<script setup lang="ts">
import { cleanText, decodeTagText, findSuspicious, formatCodePoint, type CharKind } from '~/utils/invisible'

// Input stays in memory only and is never stored.
const text = ref('')
const removeInvisible = ref(true)
const normalizeSpaces = ref(true)
const asciiPunctuation = ref(false)

const found = computed(() => findSuspicious(text.value))
const hidden = computed(() => decodeTagText(text.value))
const cleaned = computed(() => cleanText(text.value, {
  removeInvisible: removeInvisible.value,
  normalizeSpaces: normalizeSpaces.value,
  asciiPunctuation: asciiPunctuation.value
}))

const KIND_LABELS: Record<CharKind, string> = {
  'zero-width': 'Zero-width',
  'bidi': 'Text direction',
  'tag': 'Unicode tag',
  'variation': 'Variation selector',
  'space': 'Unusual space',
  'control': 'Control',
  'typography': 'Typography'
}

/** Groups equal characters so long texts give a short table. */
const summary = computed(() => {
  const groups = new Map<number, { codePoint: number, name: string, kind: CharKind, count: number, first: number }>()
  for (const f of found.value) {
    const group = groups.get(f.codePoint)
    if (group) group.count++
    else groups.set(f.codePoint, { codePoint: f.codePoint, name: f.name, kind: f.kind, count: 1, first: f.index })
  }
  return [...groups.values()].sort((a, b) => a.first - b.first)
})

const MAX_MARKED = 20000

/** The input split into plain runs and marked characters, for the highlighted view. */
const marked = computed(() => {
  const source = text.value.slice(0, MAX_MARKED)
  const parts: { text: string, mark?: string, kind?: CharKind }[] = []
  let last = 0
  for (const f of found.value) {
    if (f.index >= source.length) break
    if (f.index > last) parts.push({ text: source.slice(last, f.index) })
    parts.push({ text: f.kind === 'typography' ? f.char : formatCodePoint(f.codePoint), mark: f.name, kind: f.kind })
    last = f.index + f.char.length
  }
  if (last < source.length) parts.push({ text: source.slice(last) })
  return parts
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <UFormField label="Text">
        <UTextarea
          v-model="text"
          :rows="8"
          autoresize
          :maxrows="24"
          class="w-full"
          placeholder="Paste text from a website, a PDF, an e-mail or an AI answer"
        />
      </UFormField>
    </UCard>

    <template v-if="text">
      <UAlert
        v-if="hidden"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-eye-off"
        title="Hidden text in Unicode tag characters"
        :description="hidden"
      />

      <UAlert
        v-if="!found.length"
        color="success"
        variant="subtle"
        icon="i-pixelarticons-checkbox-on"
        title="Nothing suspicious found"
      />

      <UCard v-else>
        <template #header>
          <h2 class="font-semibold text-highlighted">
            {{ found.length }} character{{ found.length === 1 ? '' : 's' }} found
          </h2>
        </template>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="text-muted">
              <tr>
                <th class="py-1 pr-4 font-medium">
                  Code point
                </th>
                <th class="py-1 pr-4 font-medium">
                  Name
                </th>
                <th class="py-1 pr-4 font-medium">
                  Kind
                </th>
                <th class="py-1 text-right font-medium">
                  Count
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in summary"
                :key="row.codePoint"
                class="border-t border-default"
              >
                <td class="py-1 pr-4 font-mono">
                  {{ formatCodePoint(row.codePoint) }}
                </td>
                <td class="py-1 pr-4">
                  {{ row.name }}
                </td>
                <td class="py-1 pr-4 text-muted">
                  {{ KIND_LABELS[row.kind] }}
                </td>
                <td class="py-1 text-right tabular-nums">
                  {{ row.count }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <USeparator class="my-4" />

        <p class="font-mono text-sm leading-7 break-words whitespace-pre-wrap">
          <template
            v-for="(part, i) in marked"
            :key="i"
          >
            <mark
              v-if="part.mark"
              :title="part.mark"
              :class="['rounded-sm px-0.5 text-xs', part.kind === 'typography' ? 'bg-amber-500/25 text-default' : 'bg-error/25 text-error']"
            >{{ part.text }}</mark>
            <span v-else>{{ part.text }}</span>
          </template>
        </p>
      </UCard>

      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Cleaned text
            </h2>
            <CopyButton :value="cleaned" />
          </div>
        </template>
        <div class="space-y-4">
          <div class="flex flex-wrap gap-x-6 gap-y-2">
            <USwitch
              v-model="removeInvisible"
              label="Remove invisible characters"
            />
            <USwitch
              v-model="normalizeSpaces"
              label="Normal spaces"
            />
            <USwitch
              v-model="asciiPunctuation"
              label="Plain quotes, dashes and ellipses"
            />
          </div>
          <UTextarea
            :model-value="cleaned"
            readonly
            :rows="6"
            autoresize
            :maxrows="20"
            class="w-full"
            aria-label="Cleaned text"
          />
        </div>
      </UCard>
    </template>
  </div>
</template>
