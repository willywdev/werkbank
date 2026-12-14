<script setup lang="ts">
import { IMAGE_MAX_FILE_BYTES } from '~/utils/image'
import { formatBytes } from '~/utils/file'
import { alphaBounds, paperToAlpha } from '~/utils/signature'

const emit = defineEmits<{
  done: [signature: { png: Uint8Array, width: number, height: number }]
  cancel: []
}>()

// The drawing surface has a fixed resolution; CSS scales it to the dialog width.
const WIDTH = 900
const HEIGHT = 300

const canvas = ref<HTMLCanvasElement>()
const empty = ref(true)
const error = ref('')
const color = ref('#1d2b6b')
let last: { x: number, y: number } | undefined

function context(): CanvasRenderingContext2D {
  const ctx = canvas.value?.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('The browser could not create a drawing surface.')
  return ctx
}

function point(event: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  return { x: ((event.clientX - rect.left) / rect.width) * WIDTH, y: ((event.clientY - rect.top) / rect.height) * HEIGHT }
}

function down(event: PointerEvent) {
  canvas.value!.setPointerCapture(event.pointerId)
  last = point(event)
  const ctx = context()
  ctx.fillStyle = color.value
  ctx.beginPath()
  ctx.arc(last.x, last.y, 2, 0, Math.PI * 2)
  ctx.fill()
  empty.value = false
}

function move(event: PointerEvent) {
  if (!last) return
  const ctx = context()
  ctx.strokeStyle = color.value
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Pens report pressure; mouse and touch report 0.5 while pressed.
  ctx.lineWidth = 2.5 + 3 * (event.pressure || 0.5)
  for (const e of event.getCoalescedEvents?.() ?? [event]) {
    const next = point(e)
    ctx.beginPath()
    ctx.moveTo(last.x, last.y)
    ctx.lineTo(next.x, next.y)
    ctx.stroke()
    last = next
  }
}

function up() {
  last = undefined
}

function clear() {
  context().clearRect(0, 0, WIDTH, HEIGHT)
  empty.value = true
  error.value = ''
}

async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = ''
  const url = URL.createObjectURL(file)
  try {
    if (file.size > IMAGE_MAX_FILE_BYTES) throw new Error(`The file is ${formatBytes(file.size)}; the limit is ${formatBytes(IMAGE_MAX_FILE_BYTES)}.`)
    const image = new Image()
    image.src = url
    await image.decode().catch(() => {
      throw new Error('The browser could not read this image.')
    })
    const ctx = context()
    ctx.clearRect(0, 0, WIDTH, HEIGHT)
    const factor = Math.min(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight)
    const w = image.naturalWidth * factor
    const h = image.naturalHeight * factor
    ctx.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h)
    const data = ctx.getImageData(0, 0, WIDTH, HEIGHT)
    paperToAlpha(data.data)
    ctx.putImageData(data, 0, 0)
    empty.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function finish() {
  const ctx = context()
  const bounds = alphaBounds(ctx.getImageData(0, 0, WIDTH, HEIGHT).data, WIDTH, HEIGHT, 4)
  if (!bounds) {
    error.value = 'Draw your signature first.'
    return
  }
  const out = document.createElement('canvas')
  out.width = bounds.width
  out.height = bounds.height
  out.getContext('2d')!.drawImage(canvas.value!, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height)
  const blob = await new Promise<Blob | null>(resolve => out.toBlob(resolve, 'image/png'))
  if (!blob) {
    error.value = 'The browser could not create the image.'
    return
  }
  emit('done', { png: new Uint8Array(await blob.arrayBuffer()), width: bounds.width, height: bounds.height })
}
</script>

<template>
  <div class="space-y-3">
    <canvas
      ref="canvas"
      :width="WIDTH"
      :height="HEIGHT"
      class="aspect-[3/1] w-full touch-none rounded-md border border-default bg-white"
      aria-label="Signature drawing area"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    />
    <div class="flex flex-wrap items-center gap-2">
      <UButton
        icon="i-pixelarticons-eraser"
        label="Clear"
        color="neutral"
        variant="outline"
        size="sm"
        :disabled="empty"
        @click="clear"
      />
      <UButton
        as="label"
        icon="i-pixelarticons-upload"
        color="neutral"
        variant="outline"
        size="sm"
      >
        Use a picture
        <input
          type="file"
          accept="image/*"
          class="sr-only"
          @change="upload"
        >
      </UButton>
      <label class="flex items-center gap-2 text-sm text-muted">
        Ink
        <input
          v-model="color"
          type="color"
          class="h-7 w-10 cursor-pointer rounded border border-default bg-transparent"
        >
      </label>
      <div class="ml-auto flex gap-2">
        <UButton
          label="Cancel"
          color="neutral"
          variant="ghost"
          @click="emit('cancel')"
        />
        <UButton
          icon="i-pixelarticons-check"
          label="Use signature"
          :disabled="empty"
          @click="finish"
        />
      </div>
    </div>
    <p class="text-xs text-dimmed">
      For a picture, white paper is made transparent so only the ink remains.
    </p>
    <p
      v-if="error"
      class="text-sm text-error"
    >
      {{ error }}
    </p>
  </div>
</template>
