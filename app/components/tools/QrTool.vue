<script setup lang="ts">
import { downloadBlob } from '~/utils/download'
import {
  checkStyle, createQr, drawQr, pngSize, qrToSvg, svgDataUrl, wifiPayload, type ErrorCorrection, type WifiSecurity
} from '~/utils/qr'

const mode = ref<'text' | 'wifi'>('text')
const modeItems = [
  { label: 'Text or URL', icon: 'i-pixelarticons-link', value: 'text' },
  { label: 'Wi-Fi', icon: 'i-pixelarticons-wifi', value: 'wifi' }
]

const text = ref('https://example.org')
const wifi = reactive({ ssid: '', password: '', security: 'WPA' as WifiSecurity, hidden: false })
const showPassword = ref(false)
const securityItems = [
  { label: 'WPA / WPA2 / WPA3', value: 'WPA' },
  { label: 'WEP', value: 'WEP' },
  { label: 'No password', value: 'nopass' }
]

const ecc = ref<ErrorCorrection>('M')
const eccItems = [
  { label: 'L – recovers about 7 % damage', value: 'L' },
  { label: 'M – recovers about 15 % damage', value: 'M' },
  { label: 'Q – recovers about 25 % damage', value: 'Q' },
  { label: 'H – recovers about 30 % damage', value: 'H' }
]
const foreground = ref('#000000')
const background = ref('#ffffff')
const margin = ref(4)
const pngScale = ref(10)

const colorFields = [
  { label: 'Foreground', model: foreground },
  { label: 'Background', model: background }
]

const qr = computed(() => {
  try {
    const payload = mode.value === 'text' ? text.value : wifiPayload(wifi)
    const matrix = createQr(payload, ecc.value)
    const style = checkStyle({ foreground: foreground.value, background: background.value, margin: margin.value })
    const svg = qrToSvg(matrix, style)
    return {
      matrix,
      style,
      svg,
      src: svgDataUrl(svg),
      bytes: new TextEncoder().encode(payload).length
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const filename = computed(() => (mode.value === 'wifi' && wifi.ssid ? `wifi-${wifi.ssid.replace(/[^\w-]+/g, '_')}` : 'qr-code'))

function downloadSvg() {
  if ('error' in qr.value) return
  downloadBlob(new Blob([qr.value.svg], { type: 'image/svg+xml' }), `${filename.value}.svg`)
}

const toast = useToast()
function downloadPng() {
  if ('error' in qr.value) return
  const { matrix, style } = qr.value
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pngSize(matrix, style.margin, pngScale.value)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    toast.add({ title: 'Could not create the PNG', color: 'error', icon: 'i-pixelarticons-alert' })
    return
  }
  drawQr(ctx, matrix, style, pngScale.value)
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${filename.value}.png`)
  }, 'image/png')
}
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-[1fr_auto]">
    <div class="space-y-6">
      <UCard>
        <div class="space-y-4">
          <UTabs
            v-model="mode"
            :items="modeItems"
            :content="false"
            class="w-full"
          />
          <UFormField
            v-if="mode === 'text'"
            label="Content"
          >
            <UTextarea
              v-model="text"
              :rows="4"
              autoresize
              :maxrows="12"
              class="w-full"
              placeholder="https://… or any text"
            />
          </UFormField>
          <div
            v-else
            class="grid gap-4 sm:grid-cols-2"
          >
            <UFormField label="Network name (SSID)">
              <UInput
                v-model="wifi.ssid"
                class="w-full"
                autocomplete="off"
                spellcheck="false"
              />
            </UFormField>
            <UFormField label="Security">
              <USelect
                v-model="wifi.security"
                :items="securityItems"
                class="w-full"
              />
            </UFormField>
            <UFormField
              v-if="wifi.security !== 'nopass'"
              label="Password"
              help="Stays in this browser tab; it is only put into the code."
            >
              <UInput
                v-model="wifi.password"
                :type="showPassword ? 'text' : 'password'"
                class="w-full"
                autocomplete="off"
                :ui="{ trailing: 'pe-1' }"
              >
                <template #trailing>
                  <UButton
                    color="neutral"
                    variant="link"
                    size="sm"
                    :icon="showPassword ? 'i-pixelarticons-eye-off' : 'i-pixelarticons-eye'"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    :aria-pressed="showPassword"
                    @click="showPassword = !showPassword"
                  />
                </template>
              </UInput>
            </UFormField>
            <USwitch
              v-model="wifi.hidden"
              label="Hidden network"
              class="self-end pb-2"
            />
          </div>
        </div>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="font-semibold">
            Appearance
          </h2>
        </template>
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField label="Error correction">
            <USelect
              v-model="ecc"
              :items="eccItems"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="`Quiet zone: ${margin} modules`">
            <USlider
              v-model="margin"
              :min="0"
              :max="8"
              class="pt-3"
            />
          </UFormField>
          <UFormField
            v-for="field in colorFields"
            :key="field.label"
            :label="field.label"
          >
            <div class="flex gap-2">
              <UPopover>
                <UButton
                  color="neutral"
                  variant="outline"
                  icon="i-pixelarticons-pipette"
                  :aria-label="`Pick the ${field.label.toLowerCase()} colour`"
                />
                <template #content>
                  <UColorPicker
                    v-model="field.model.value"
                    class="p-2"
                  />
                </template>
              </UPopover>
              <UInput
                v-model="field.model.value"
                class="w-full font-mono"
                spellcheck="false"
              />
            </div>
          </UFormField>
        </div>
      </UCard>
    </div>

    <UCard class="lg:w-80">
      <div class="space-y-4">
        <UAlert
          v-if="'error' in qr"
          color="error"
          variant="subtle"
          icon="i-pixelarticons-alert"
          :title="qr.error"
        />
        <template v-else>
          <img
            :src="qr.src"
            alt="Generated QR code"
            class="mx-auto aspect-square w-full max-w-72 rounded-md ring ring-default"
          >
          <p class="text-center text-sm text-muted">
            Version {{ qr.matrix.version }} · {{ qr.matrix.size }} × {{ qr.matrix.size }} modules · {{ qr.bytes }} bytes
          </p>
          <UAlert
            v-for="warning in qr.style.warnings"
            :key="warning"
            color="warning"
            variant="subtle"
            icon="i-pixelarticons-warning-box"
            :description="warning"
          />
          <UFormField :label="`PNG size: ${pngSize(qr.matrix, qr.style.margin, pngScale)} px`">
            <USlider
              v-model="pngScale"
              :min="2"
              :max="40"
              class="pt-3"
            />
          </UFormField>
          <div class="grid grid-cols-2 gap-2">
            <UButton
              icon="i-pixelarticons-download"
              label="PNG"
              block
              @click="downloadPng"
            />
            <UButton
              icon="i-pixelarticons-download"
              label="SVG"
              color="neutral"
              variant="outline"
              block
              @click="downloadSvg"
            />
          </div>
        </template>
      </div>
    </UCard>
  </div>
</template>
