<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import {
  generatePassphrase, generatePassword, passphraseEntropy, passwordEntropy, strengthLabel,
  PASSPHRASE_MAX_WORDS, PASSPHRASE_MIN_WORDS, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH,
  type CharsetName, type StrengthLevel
} from '~/utils/password'
import { GERMAN_WORDS } from '~/utils/wordlist-de'

// Ergebnisse bleiben nur im Speicher, nichts landet im localStorage.
const mode = ref<'passwort' | 'passphrase'>('passwort')
const tabs: TabsItem[] = [
  { label: 'Passwort', value: 'passwort', icon: 'i-lucide-key-round' },
  { label: 'Passphrase', value: 'passphrase', icon: 'i-lucide-text-cursor-input' }
]

const length = ref(20)
const sets = reactive<Record<CharsetName, boolean>>({ lower: true, upper: true, digits: true, symbols: true })
const excludeAmbiguous = ref(false)

const words = ref(6)
const separator = ref('-')
const capitalize = ref(false)
const appendNumber = ref(true)

const result = ref('')
const error = ref('')

const selectedSets = computed(() => (Object.keys(sets) as CharsetName[]).filter(name => sets[name]))

const entropy = computed(() => mode.value === 'passwort'
  ? passwordEntropy({ length: length.value, sets: selectedSets.value, excludeAmbiguous: excludeAmbiguous.value })
  : passphraseEntropy({ words: words.value, separator: separator.value, appendNumber: appendNumber.value }, GERMAN_WORDS.length))

const strengthColor: Record<StrengthLevel, 'error' | 'warning' | 'success' | 'primary'> = {
  'schwach': 'error',
  'mittel': 'warning',
  'stark': 'success',
  'sehr stark': 'primary'
}
const strength = computed(() => strengthLabel(entropy.value))

function generate() {
  error.value = ''
  try {
    result.value = mode.value === 'passwort'
      ? generatePassword({ length: length.value, sets: selectedSets.value, excludeAmbiguous: excludeAmbiguous.value })
      : generatePassphrase({ words: words.value, separator: separator.value, capitalize: capitalize.value, appendNumber: appendNumber.value }, GERMAN_WORDS)
  } catch (e) {
    result.value = ''
    error.value = e instanceof Error ? e.message : String(e)
  }
}

// Erst im Browser erzeugen: beim Vorrendern darf kein Passwort ins HTML gelangen.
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
        <template v-if="mode === 'passwort'">
          <UFormField :label="`Länge: ${length} Zeichen`">
            <USlider
              v-model="length"
              :min="PASSWORD_MIN_LENGTH"
              :max="Math.min(PASSWORD_MAX_LENGTH, 128)"
            />
          </UFormField>
          <UFormField label="Zeichenarten">
            <div class="grid gap-2 sm:grid-cols-2">
              <UCheckbox
                v-model="sets.lower"
                label="Kleinbuchstaben (a–z)"
              />
              <UCheckbox
                v-model="sets.upper"
                label="Großbuchstaben (A–Z)"
              />
              <UCheckbox
                v-model="sets.digits"
                label="Ziffern (0–9)"
              />
              <UCheckbox
                v-model="sets.symbols"
                label="Sonderzeichen (!#$% …)"
              />
            </div>
          </UFormField>
          <UCheckbox
            v-model="excludeAmbiguous"
            label="Verwechselbare Zeichen weglassen (I, l, 1, O, 0, o, |)"
          />
        </template>

        <template v-else>
          <UFormField
            :label="`Anzahl Wörter: ${words}`"
            :description="`Deutsche Wortliste mit ${GERMAN_WORDS.length} Wörtern`"
          >
            <USlider
              v-model="words"
              :min="PASSPHRASE_MIN_WORDS"
              :max="PASSPHRASE_MAX_WORDS"
            />
          </UFormField>
          <UFormField label="Trennzeichen">
            <UInput
              v-model="separator"
              maxlength="3"
              class="w-24"
            />
          </UFormField>
          <div class="grid gap-2 sm:grid-cols-2">
            <UCheckbox
              v-model="capitalize"
              label="Wörter großschreiben"
            />
            <UCheckbox
              v-model="appendNumber"
              label="Zahl anhängen"
            />
          </div>
        </template>
      </div>
    </UCard>

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="Keine Erzeugung möglich"
      :description="error"
    />

    <UCard v-else>
      <div class="space-y-4">
        <UFormField label="Ergebnis">
          <UInput
            :model-value="result"
            readonly
            size="xl"
            class="w-full font-mono"
            aria-label="Erzeugtes Passwort"
          />
        </UFormField>
        <div class="flex flex-wrap items-center gap-2">
          <CopyButton :value="result" />
          <UButton
            icon="i-lucide-refresh-cw"
            label="Neu erzeugen"
            color="neutral"
            variant="outline"
            @click="generate"
          />
          <UBadge
            :color="strengthColor[strength]"
            variant="soft"
            :label="`${strength} · ca. ${Math.round(entropy)} Bit`"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>
