<script setup lang="ts">
import { parseCurl, toFetch, toHttpie, toPython, type CurlRequest } from '~/utils/curl'

// Input stays in memory only and is never stored.
const command = ref('')
const target = ref<'fetch' | 'python' | 'httpie'>('fetch')

const TARGETS = [
  { label: 'JavaScript fetch', value: 'fetch' },
  { label: 'Python requests', value: 'python' },
  { label: 'HTTPie', value: 'httpie' }
]

const parsed = computed<{ request?: CurlRequest, error?: string }>(() => {
  if (!command.value.trim()) return {}
  try {
    return { request: parseCurl(command.value) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const code = computed(() => {
  const request = parsed.value.request
  if (!request) return ''
  if (target.value === 'python') return toPython(request)
  if (target.value === 'httpie') return toHttpie(request)
  return toFetch(request)
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField
          label="cURL command"
          help="For example from the browser's developer tools: Network → right-click a request → Copy as cURL (bash)."
        >
          <UTextarea
            v-model="command"
            :rows="6"
            autoresize
            :maxrows="20"
            class="w-full font-mono"
            placeholder="curl -X POST https://api.example.com/items -H 'Content-Type: application/json' -d '{&quot;name&quot;: &quot;test&quot;}'"
          />
        </UFormField>
        <UFormField label="Convert to">
          <USelect
            v-model="target"
            :items="TARGETS"
            class="w-52"
          />
        </UFormField>
      </div>
    </UCard>

    <UAlert
      v-if="parsed.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot read the command"
      :description="parsed.error"
    />

    <template v-else-if="parsed.request">
      <UCard>
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              {{ TARGETS.find(t => t.value === target)?.label }}
            </h2>
            <CopyButton :value="code" />
          </div>
        </template>
        <pre class="max-h-[32rem] overflow-auto font-mono text-sm">{{ code }}</pre>
      </UCard>

      <UAlert
        v-for="warning in parsed.request.warnings"
        :key="warning"
        color="warning"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
        :title="warning"
      />
      <UAlert
        v-if="parsed.request.insecure && target === 'fetch'"
        color="warning"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
        title="-k (skip certificate check) has no equivalent in fetch."
      />
    </template>
  </div>
</template>
