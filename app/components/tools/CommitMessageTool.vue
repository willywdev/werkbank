<script setup lang="ts">
import { checkHeader, COMMIT_TYPES, formatHeader, formatMessage, improveMessage, INPUT_MAX, TYPE_LABELS, type CommitType } from '~/utils/commit'

// The message stays in memory only; everything runs in this tab.
const input = ref('')
const EXAMPLES = [
  'fixed login error when the password is empty, closes #42',
  'Added dark mode toggle and fixed the date format in settings',
  'The upload limit was raised to 50 MB because users asked for bigger PDFs'
]

const result = computed(() => improveMessage(input.value))

const typeOverride = ref<CommitType>()
const scopeOverride = ref<string>()
const breakingOn = ref<boolean>()
// Overrides belong to one input; new input starts from the rules again.
watch(input, () => {
  typeOverride.value = undefined
  scopeOverride.value = undefined
  breakingOn.value = undefined
})

const type = computed({
  get: () => typeOverride.value ?? result.value?.header.type ?? 'chore',
  set: (v) => {
    typeOverride.value = v
  }
})
const scope = computed({
  get: () => scopeOverride.value ?? result.value?.header.scope ?? '',
  set: (v) => {
    scopeOverride.value = v.trim().toLowerCase().replace(/[^\w./-]+/g, '-')
  }
})
const breaking = computed({
  get: () => breakingOn.value ?? result.value?.header.breaking ?? false,
  set: (v) => {
    breakingOn.value = v
  }
})
const typeItems = COMMIT_TYPES.map(t => ({ label: `${t} · ${TYPE_LABELS[t]}`, value: t }))

const header = computed(() => result.value && { ...result.value.header, type: type.value, scope: scope.value, breaking: breaking.value })
const message = computed(() => {
  if (!result.value || !header.value) return ''
  const footer = result.value.footer.filter(l => breaking.value || !l.startsWith('BREAKING CHANGE:'))
  return formatMessage(header.value, result.value.body, footer)
})
const checks = computed(() => header.value ? checkHeader(formatHeader(header.value)) : [])
const quoted = computed(() => `git commit ${message.value.split('\n\n').map(p => `-m '${p.replace(/'/g, `'\\''`)}'`).join(' ')}`)
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-3">
        <UFormField
          label="Your commit message"
          help="Plain English, as you would say it. The first line becomes the summary, further lines the body."
        >
          <UTextarea
            v-model="input"
            class="w-full"
            :rows="3"
            autoresize
            :maxlength="INPUT_MAX"
            placeholder="fixed login error when the password is empty"
            :ui="{ base: 'font-mono' }"
            autofocus
          />
        </UFormField>
        <div class="flex flex-wrap items-center gap-2 text-xs text-dimmed">
          <span>Try:</span>
          <button
            v-for="example in EXAMPLES"
            :key="example"
            type="button"
            class="keycap max-w-full truncate hover:text-highlighted"
            @click="input = example"
          >
            {{ example }}
          </button>
        </div>
      </div>
    </UCard>

    <UCard v-if="result && header">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="font-display font-semibold tracking-wide text-highlighted">
            Commit message
          </h2>
          <CopyButton :value="message" />
        </div>
      </template>

      <div class="space-y-5">
        <div class="commit-output">
          <pre class="font-mono text-sm whitespace-pre-wrap break-words text-highlighted">{{ message }}</pre>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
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
      v-if="result"
      variant="subtle"
    >
      <template #header>
        <h2 class="font-display font-semibold tracking-wide text-highlighted">
          What was improved
        </h2>
      </template>
      <div class="space-y-3 text-sm">
        <p
          v-if="!result.changes.length"
          class="text-muted"
        >
          Nothing to change: this already is a good Conventional Commit message.
        </p>
        <ul
          v-else
          class="space-y-1"
        >
          <li
            v-for="change in result.changes"
            :key="change"
            class="flex items-start gap-2 text-muted"
          >
            <UIcon
              name="i-pixelarticons-check"
              class="mt-0.5 size-4 shrink-0 text-primary"
            />
            {{ change }}
          </li>
        </ul>
        <UAlert
          v-for="hint in result.hints"
          :key="hint"
          color="warning"
          variant="subtle"
          icon="i-pixelarticons-warning-box"
          :description="hint"
        />
      </div>
    </UCard>
  </div>
</template>

<style scoped>
.commit-output {
  min-height: 4.5rem;
  padding: 1rem 1.125rem;
  background: var(--color-ink-950);
  border: 2px solid var(--ui-border-accented);
  border-left: 4px solid var(--ui-primary);
  border-radius: 0.375rem;
  box-shadow: var(--shadow-hard-sm);
}
</style>
