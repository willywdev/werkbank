<script setup lang="ts">
import { generateIds, inspectId, type IdKind } from '~/utils/ids'

const kinds: { label: string, value: IdKind }[] = [
  { label: 'UUID v4 (random)', value: 'uuid4' },
  { label: 'UUID v7 (time-ordered)', value: 'uuid7' },
  { label: 'ULID', value: 'ulid' }
]

const kind = ref<IdKind>('uuid4')
const count = ref(5)
const uppercase = ref(false)
const hyphens = ref(true)

const ids = ref<string[]>([])
const error = ref('')
const output = computed(() => ids.value.join('\n'))

function generate() {
  error.value = ''
  try {
    ids.value = generateIds(kind.value, count.value, { uppercase: uppercase.value, hyphens: hyphens.value })
  } catch (e) {
    ids.value = []
    error.value = e instanceof Error ? e.message : String(e)
  }
}

// Generate in the browser only, so every visitor gets fresh IDs.
onMounted(() => {
  generate()
  watch([kind, count, uppercase, hyphens], generate)
})

const inspectInput = ref('')
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium' })

const inspection = computed(() => {
  if (!inspectInput.value.trim()) {
    return undefined
  }
  try {
    const info = inspectId(inspectInput.value)
    const rows: { label: string, value: string }[] = []
    if (info.kind === 'uuid') {
      rows.push({ label: 'Type', value: `UUID version ${info.version}` }, { label: 'Variant', value: info.variant })
    } else {
      rows.push({ label: 'Type', value: 'ULID' })
    }
    rows.push({ label: 'Normalized', value: info.normalized })
    if (info.timestamp) {
      rows.push(
        { label: 'Timestamp (UTC)', value: info.timestamp.toISOString() },
        { label: 'Timestamp (local)', value: dateFormat.format(info.timestamp) }
      )
    }
    return { rows }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Generate
        </h2>
      </template>

      <div class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField label="Type">
            <USelect
              v-model="kind"
              :items="kinds"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Count"
            help="1 to 1000"
          >
            <UInputNumber
              v-model="count"
              :min="1"
              :max="1000"
              class="w-full"
            />
          </UFormField>
        </div>

        <div
          v-if="kind !== 'ulid'"
          class="flex flex-wrap gap-6"
        >
          <USwitch
            v-model="hyphens"
            label="Hyphens"
          />
          <USwitch
            v-model="uppercase"
            label="Uppercase"
          />
        </div>

        <UAlert
          v-if="error"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          title="Cannot generate"
          :description="error"
        />

        <UTextarea
          v-else
          :model-value="output"
          readonly
          :rows="Math.min(Math.max(count, 1), 10)"
          class="w-full font-mono"
          aria-label="Generated IDs"
        />

        <div class="flex flex-wrap gap-2">
          <CopyButton
            :value="output"
            :label="count > 1 ? 'Copy all' : 'Copy'"
          />
          <UButton
            icon="i-pixelarticons-reload"
            label="Regenerate"
            color="neutral"
            variant="outline"
            @click="generate"
          />
        </div>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Inspect
        </h2>
      </template>

      <div class="space-y-4">
        <UFormField label="UUID or ULID">
          <UInput
            v-model="inspectInput"
            placeholder="e.g. 017f22e2-79b0-7cc3-98c4-dc0c0c07398f"
            class="w-full font-mono"
          />
        </UFormField>

        <UAlert
          v-if="inspection?.error"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          title="Invalid ID"
          :description="inspection.error"
        />

        <dl
          v-else-if="inspection?.rows"
          class="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]"
        >
          <template
            v-for="row in inspection.rows"
            :key="row.label"
          >
            <dt class="text-sm text-muted">
              {{ row.label }}
            </dt>
            <dd class="font-mono text-sm break-all">
              {{ row.value }}
            </dd>
          </template>
        </dl>
      </div>
    </UCard>
  </div>
</template>
