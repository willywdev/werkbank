<script setup lang="ts">
import {
  runRegexWithTimeout, segmentText, validateFlags, MAX_MATCHES,
  type MatchResult, type WorkerLike
} from '~/utils/regex'

const TIMEOUT_MS = 1000

const pattern = ref('(?<word>\\w+)@(?<domain>[\\w.-]+)')
const flags = ref('g')
const text = ref('Contact alice@example.com or bob@mail.example.org for details.')

const result = ref<MatchResult>()
const error = ref('')
const running = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let run = 0

function createWorker(): WorkerLike {
  return new Worker(new URL('../../workers/regex.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike
}

async function evaluate() {
  const current = ++run
  error.value = ''
  const flagError = validateFlags(flags.value)
  if (flagError) {
    result.value = undefined
    error.value = flagError
    return
  }
  if (!pattern.value) {
    result.value = undefined
    return
  }
  running.value = true
  try {
    const next = await runRegexWithTimeout({ pattern: pattern.value, flags: flags.value, text: text.value }, createWorker, TIMEOUT_MS)
    if (current === run) result.value = next
  } catch (e) {
    if (current === run) {
      result.value = undefined
      error.value = e instanceof Error ? e.message : String(e)
    }
  } finally {
    if (current === run) running.value = false
  }
}

// Debounced: a new worker is started at most every 250 ms while typing.
onMounted(() => {
  watch([pattern, flags, text], () => {
    clearTimeout(timer)
    timer = setTimeout(evaluate, 250)
  }, { immediate: true })
})
onBeforeUnmount(() => clearTimeout(timer))

const segments = computed(() => result.value ? segmentText(text.value, result.value.matches) : [{ text: text.value }])

const flagHelp = 'g global · i ignore case · m multiline · s dotAll · u unicode · v unicode sets · y sticky · d indices'
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <UFormField label="Pattern">
            <UInput
              v-model="pattern"
              class="w-full font-mono"
              placeholder="[a-z]+"
              spellcheck="false"
            >
              <template #leading>
                <span class="font-mono text-muted">/</span>
              </template>
              <template #trailing>
                <span class="font-mono text-muted">/</span>
              </template>
            </UInput>
          </UFormField>
          <UFormField label="Flags">
            <UInput
              v-model="flags"
              class="w-full font-mono"
              placeholder="gi"
              spellcheck="false"
            />
          </UFormField>
        </div>
        <p class="text-xs text-muted">
          {{ flagHelp }}
        </p>
        <UFormField label="Test text">
          <UTextarea
            v-model="text"
            :rows="6"
            autoresize
            class="w-full font-mono"
            spellcheck="false"
          />
        </UFormField>
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="No result"
      :description="error"
    />

    <template v-else-if="result">
      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-semibold text-highlighted">
              Highlighted matches
            </h2>
            <UBadge
              :label="`${result.matches.length}${result.truncated ? '+' : ''} ${result.matches.length === 1 ? 'match' : 'matches'}`"
              :color="result.matches.length ? 'success' : 'neutral'"
              variant="soft"
            />
            <UBadge
              v-if="result.truncated"
              color="warning"
              variant="soft"
              :label="`Showing the first ${MAX_MATCHES}`"
            />
            <UIcon
              v-if="running"
              name="i-lucide-loader-circle"
              class="animate-spin text-muted"
            />
          </div>
        </template>
        <p class="font-mono text-sm break-words whitespace-pre-wrap">
          <template
            v-for="(segment, i) in segments"
            :key="i"
          >
            <mark
              v-if="segment.match !== undefined"
              :class="segment.match % 2 === 0 ? 'bg-primary/25 text-highlighted' : 'bg-secondary/25 text-highlighted'"
              class="rounded-sm"
              :title="`Match ${segment.match + 1}`"
            >{{ segment.text }}</mark>
            <template v-else>
              {{ segment.text }}
            </template>
          </template>
        </p>
      </UCard>

      <UCard v-if="result.matches.length">
        <template #header>
          <h2 class="font-semibold text-highlighted">
            Matches and groups
          </h2>
        </template>
        <ol class="space-y-3">
          <li
            v-for="(match, i) in result.matches.slice(0, 200)"
            :key="i"
            class="space-y-1"
          >
            <div class="flex flex-wrap items-baseline gap-2 text-sm">
              <UBadge
                :label="`#${i + 1}`"
                variant="soft"
                color="neutral"
              />
              <code class="font-mono break-all">{{ match.value === '' ? '(empty)' : match.value }}</code>
              <span class="text-muted">at {{ match.start }}–{{ match.end }}</span>
            </div>
            <ul
              v-if="match.groups.length"
              class="ms-8 space-y-1 text-sm"
            >
              <li
                v-for="group in match.groups"
                :key="group.index"
                class="flex flex-wrap gap-2"
              >
                <span class="text-muted">Group {{ group.index }}<template v-if="group.name"> ({{ group.name }})</template>:</span>
                <code class="font-mono break-all">{{ group.value ?? '(not matched)' }}</code>
              </li>
            </ul>
          </li>
        </ol>
        <p
          v-if="result.matches.length > 200"
          class="mt-3 text-sm text-muted"
        >
          Only the first 200 matches are listed in detail.
        </p>
      </UCard>
    </template>
  </div>
</template>
