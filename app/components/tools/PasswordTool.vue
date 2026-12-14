<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import {
  generatePassphrase, generatePassword, passphraseEntropy, passwordEntropy, strengthLabel,
  PASSPHRASE_MAX_WORDS, PASSPHRASE_MIN_WORDS, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH,
  type CharsetName, type StrengthLevel
} from '~/utils/password'
import { EFF_WORDS } from '~/utils/wordlist-eff'

// Results live in memory only; nothing is written to localStorage.
const mode = ref<'password' | 'passphrase'>('password')
const tabs: TabsItem[] = [
  { label: 'Password', value: 'password', icon: 'i-pixelarticons-key' },
  { label: 'Passphrase', value: 'passphrase', icon: 'i-pixelarticons-text-cursor-input' }
]

const length = ref(20)
const sets = reactive<Record<CharsetName, boolean>>({ lower: true, upper: true, digits: true, symbols: true })
const excludeAmbiguous = ref(false)

const words = ref(6)
const separator = ref('-')
const capitalize = ref(false)
const appendNumber = ref(false)

const result = ref('')
const error = ref('')

const selectedSets = computed(() => (Object.keys(sets) as CharsetName[]).filter(name => sets[name]))

const entropy = computed(() => mode.value === 'password'
  ? passwordEntropy({ length: length.value, sets: selectedSets.value, excludeAmbiguous: excludeAmbiguous.value })
  : passphraseEntropy({ words: words.value, separator: separator.value, appendNumber: appendNumber.value }, EFF_WORDS.length))

const strengthColor: Record<StrengthLevel, 'error' | 'warning' | 'success' | 'primary'> = {
  'weak': 'error',
  'fair': 'warning',
  'strong': 'success',
  'very strong': 'primary'
}
const strength = computed(() => strengthLabel(entropy.value))

function generate() {
  error.value = ''
  try {
    result.value = mode.value === 'password'
      ? generatePassword({ length: length.value, sets: selectedSets.value, excludeAmbiguous: excludeAmbiguous.value })
      : generatePassphrase({ words: words.value, separator: separator.value, capitalize: capitalize.value, appendNumber: appendNumber.value }, EFF_WORDS)
  } catch (e) {
    result.value = ''
    error.value = e instanceof Error ? e.message : String(e)
  }
}

// Generate in the browser only: no password may end up in the prerendered HTML.
onMounted(() => {
  generate()
  watch([mode, length, selectedSets, excludeAmbiguous, words, separator, capitalize, appendNumber], generate)
})
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <UCard>
      <div class="space-y-6">
        <template v-if="mode === 'password'">
          <UFormField :label="`Length: ${length} characters`">
            <USlider
              v-model="length"
              :min="PASSWORD_MIN_LENGTH"
              :max="Math.min(PASSWORD_MAX_LENGTH, 128)"
            />
          </UFormField>
          <UFormField label="Character sets">
            <div class="grid gap-2 sm:grid-cols-2">
              <UCheckbox
                v-model="sets.lower"
                label="Lowercase (a–z)"
              />
              <UCheckbox
                v-model="sets.upper"
                label="Uppercase (A–Z)"
              />
              <UCheckbox
                v-model="sets.digits"
                label="Digits (0–9)"
              />
              <UCheckbox
                v-model="sets.symbols"
                label="Symbols (!#$% …)"
              />
            </div>
          </UFormField>
          <UCheckbox
            v-model="excludeAmbiguous"
            label="Exclude ambiguous characters (I, l, 1, O, 0, o, |)"
          />
        </template>

        <template v-else>
          <UFormField
            :label="`Words: ${words}`"
            :description="`EFF wordlist with ${EFF_WORDS.length.toLocaleString('en')} words`"
          >
            <USlider
              v-model="words"
              :min="PASSPHRASE_MIN_WORDS"
              :max="PASSPHRASE_MAX_WORDS"
            />
          </UFormField>
          <UFormField label="Separator">
            <UInput
              v-model="separator"
              maxlength="3"
              class="w-24"
            />
          </UFormField>
          <div class="grid gap-2 sm:grid-cols-2">
            <UCheckbox
              v-model="capitalize"
              label="Capitalize words"
            />
            <UCheckbox
              v-model="appendNumber"
              label="Append a number"
            />
          </div>
        </template>
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot generate"
      :description="error"
    />

    <UCard v-else>
      <div class="space-y-4">
        <UFormField label="Result">
          <UInput
            :model-value="result"
            readonly
            size="xl"
            class="w-full font-mono"
            aria-label="Generated password"
          />
        </UFormField>
        <div class="flex flex-wrap items-center gap-2">
          <CopyButton :value="result" />
          <UButton
            icon="i-pixelarticons-reload"
            label="Regenerate"
            color="neutral"
            variant="outline"
            @click="generate"
          />
          <UBadge
            :color="strengthColor[strength]"
            variant="soft"
            :label="`${strength} · approx. ${Math.round(entropy)} bits`"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>
