<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { formatBytes, readFileBytes } from '~/utils/file'
import { findMatchingHash, hashAll, hashText, HASH_MAX_FILE_BYTES, type HashResult } from '~/utils/hash'

// Input stays in memory only and is never stored.
const mode = ref<'text' | 'file'>('text')
const tabs: TabsItem[] = [
  { label: 'Text', value: 'text', icon: 'i-pixelarticons-text-start-t' },
  { label: 'File', value: 'file', icon: 'i-pixelarticons-file' }
]

const text = ref('')
const file = ref<File | null>(null)
const uppercase = ref(false)
const expected = ref('')

const results = ref<HashResult[]>([])
const error = ref('')
const busy = ref(false)
let run = 0

async function update() {
  const current = ++run
  error.value = ''
  try {
    let next: HashResult[] = []
    if (mode.value === 'text') {
      next = await hashText(text.value)
    } else if (file.value) {
      busy.value = true
      next = await hashAll(await readFileBytes(file.value, HASH_MAX_FILE_BYTES))
    }
    if (current === run) {
      results.value = next
    }
  } catch (e) {
    if (current === run) {
      results.value = []
      error.value = e instanceof Error ? e.message : String(e)
    }
  } finally {
    if (current === run) {
      busy.value = false
    }
  }
}

onMounted(() => {
  watch([mode, text, file], update, { immediate: true })
})

const display = computed(() => results.value.map(r => ({
  ...r,
  value: uppercase.value ? r.hex.toUpperCase() : r.hex
})))

const match = computed(() => findMatchingHash(expected.value, results.value))
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <UCard>
      <UFormField
        v-if="mode === 'text'"
        label="Text"
        help="Encoded as UTF-8 before hashing."
      >
        <UTextarea
          v-model="text"
          :rows="5"
          autoresize
          class="w-full"
          placeholder="Enter text to hash"
        />
      </UFormField>

      <UFormField
        v-else
        label="File"
        :help="`Up to ${formatBytes(HASH_MAX_FILE_BYTES)}. The file is processed in memory and never uploaded.`"
      >
        <UFileUpload
          v-model="file"
          label="Drop a file here"
          description="or click to choose one"
          :file-image="false"
          class="w-full"
        />
      </UFormField>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot hash"
      :description="error"
    />

    <UCard v-else-if="display.length">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Hashes
          </h2>
          <USwitch
            v-model="uppercase"
            label="Uppercase"
          />
        </div>
      </template>

      <div class="space-y-4">
        <UFormField
          v-for="row in display"
          :key="row.algorithm"
          :label="row.algorithm"
          :hint="row.algorithm === 'SHA-1' ? 'Legacy, not collision-resistant' : undefined"
        >
          <div class="flex gap-2">
            <UInput
              :model-value="row.value"
              readonly
              class="w-full font-mono"
              :aria-label="`${row.algorithm} hash`"
            />
            <CopyButton :value="row.value" />
          </div>
        </UFormField>

        <USeparator />

        <UFormField
          label="Compare with an expected hash"
          help="Hex or Base64. Checked against all algorithms."
        >
          <UInput
            v-model="expected"
            class="w-full font-mono"
            placeholder="Paste a checksum"
          />
        </UFormField>

        <template v-if="expected.trim()">
          <UAlert
            v-if="match"
            color="success"
            variant="subtle"
            icon="i-pixelarticons-checkbox-on"
            :title="`Match: ${match}`"
          />
          <UAlert
            v-else
            color="warning"
            variant="subtle"
            icon="i-pixelarticons-close-box"
            title="No match"
            description="The expected hash does not match any of the computed hashes."
          />
        </template>
      </div>
    </UCard>

    <UProgress v-else-if="busy" />
  </div>
</template>
