<script setup lang="ts">
import { contrastRatio, parseColor, toHex, toHslString, toRgbString, wcagChecks, type Rgba } from '~/utils/color'

function useColor(initial: string) {
  const input = ref(initial)
  const parsed = computed<{ color?: Rgba, error?: string }>(() => {
    try {
      return { color: parseColor(input.value) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  })
  // Hex value for the picker; translucent colors are shown opaque there.
  const pickerValue = computed({
    get: () => parsed.value.color ? toHex({ ...parsed.value.color, a: 1 }) : '#000000',
    set: (value: string) => {
      input.value = value
    }
  })
  return { input, parsed, pickerValue }
}

const main = useColor('#4f46e5')

const formats = computed(() => {
  const color = main.parsed.value.color
  if (!color) return []
  return [
    { label: 'HEX', value: toHex(color) },
    { label: 'RGB', value: toRgbString(color) },
    { label: 'HSL', value: toHslString(color) }
  ]
})

const fg = useColor('#1e293b')
const bg = useColor('#f8fafc')

const contrast = computed(() => {
  const f = fg.parsed.value.color
  const b = bg.parsed.value.color
  if (!f || !b) return undefined
  const ratio = contrastRatio(f, b)
  return { ratio, checks: wcagChecks(ratio), fg: toRgbString(f), bg: toRgbString(b) }
})

function swap() {
  const value = fg.input.value
  fg.input.value = bg.input.value
  bg.input.value = value
}
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          Convert
        </h2>
      </template>
      <div class="space-y-4">
        <UFormField
          label="Color"
          help="HEX, rgb() or hsl(), with optional alpha"
          :error="main.parsed.value.error"
        >
          <div class="flex gap-2">
            <UPopover>
              <UButton
                color="neutral"
                variant="outline"
                icon="i-pixelarticons-pipette"
                aria-label="Pick a color"
              />
              <template #content>
                <UColorPicker
                  v-model="main.pickerValue.value"
                  class="p-2"
                />
              </template>
            </UPopover>
            <UInput
              v-model="main.input.value"
              class="w-full font-mono"
              spellcheck="false"
            />
          </div>
        </UFormField>

        <div
          v-if="main.parsed.value.color"
          class="flex flex-col gap-4 sm:flex-row"
        >
          <div
            class="h-24 rounded-lg ring ring-default sm:w-40"
            :style="{ backgroundColor: toRgbString(main.parsed.value.color) }"
            role="img"
            :aria-label="`Color swatch ${toHex(main.parsed.value.color)}`"
          />
          <div class="flex-1 space-y-2">
            <div
              v-for="format in formats"
              :key="format.label"
              class="flex items-center gap-2"
            >
              <span class="w-12 text-sm text-muted">{{ format.label }}</span>
              <UInput
                :model-value="format.value"
                readonly
                class="w-full font-mono"
                :aria-label="format.label"
              />
              <CopyButton :value="format.value" />
            </div>
          </div>
        </div>
      </div>
    </UCard>

    <UCard>
      <template #header>
        <h2 class="font-semibold text-highlighted">
          WCAG contrast
        </h2>
      </template>
      <div class="space-y-4">
        <div class="grid items-end gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <UFormField
            label="Text color"
            :error="fg.parsed.value.error"
          >
            <div class="flex gap-2">
              <UPopover>
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-pixelarticons-pipette"
                  aria-label="Pick the text color"
                />
                <template #content>
                  <UColorPicker
                    v-model="fg.pickerValue.value"
                    class="p-2"
                  />
                </template>
              </UPopover>
              <UInput
                v-model="fg.input.value"
                class="w-full font-mono"
                spellcheck="false"
              />
            </div>
          </UFormField>
          <UButton
            icon="i-pixelarticons-sort-horizontal"
            color="neutral"
            variant="ghost"
            aria-label="Swap colors"
            @click="swap"
          />
          <UFormField
            label="Background color"
            :error="bg.parsed.value.error"
          >
            <div class="flex gap-2">
              <UPopover>
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-pixelarticons-pipette"
                  aria-label="Pick the background color"
                />
                <template #content>
                  <UColorPicker
                    v-model="bg.pickerValue.value"
                    class="p-2"
                  />
                </template>
              </UPopover>
              <UInput
                v-model="bg.input.value"
                class="w-full font-mono"
                spellcheck="false"
              />
            </div>
          </UFormField>
        </div>

        <template v-if="contrast">
          <div
            class="rounded-lg p-6 ring ring-default"
            :style="{ color: contrast.fg, backgroundColor: contrast.bg }"
          >
            <p class="text-2xl font-bold">
              Large text sample
            </p>
            <p>
              Normal text sample: the quick brown fox jumps over the lazy dog.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <span class="text-3xl font-semibold text-highlighted">{{ (Math.floor(contrast.ratio * 100) / 100).toFixed(2) }}:1</span>
            <UBadge
              v-for="check in contrast.checks"
              :key="check.label"
              :color="check.pass ? 'success' : 'error'"
              variant="soft"
              :icon="check.pass ? 'i-pixelarticons-check' : 'i-pixelarticons-close'"
              :label="`${check.label} (≥ ${check.required}:1)`"
            />
          </div>
          <p class="text-xs text-muted">
            Large text means at least 24 px regular or 18.66 px bold. A translucent background is placed on white first.
          </p>
        </template>
      </div>
    </UCard>
  </div>
</template>
