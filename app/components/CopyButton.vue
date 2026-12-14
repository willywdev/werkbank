<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: string
  label?: string
  /** Show only the icon; the label is still announced to screen readers. */
  iconOnly?: boolean
}>(), {
  label: 'Copy',
  iconOnly: false
})

const toast = useToast()
const copied = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value)
    copied.value = true
    clearTimeout(resetTimer)
    resetTimer = setTimeout(() => (copied.value = false), 1500)
  } catch {
    toast.add({
      title: 'Could not copy',
      description: 'The browser denied access to the clipboard.',
      color: 'error',
      icon: 'i-pixelarticons-alert'
    })
  }
}

onBeforeUnmount(() => clearTimeout(resetTimer))
</script>

<template>
  <UButton
    :icon="copied ? 'i-pixelarticons-check' : 'i-pixelarticons-copy'"
    :label="iconOnly ? undefined : (copied ? 'Copied' : label)"
    :aria-label="iconOnly ? (copied ? 'Copied' : label) : undefined"
    :disabled="!value"
    :color="copied ? 'success' : 'neutral'"
    :ui="{ leadingIcon: copied ? 'animate-pop' : undefined }"
    :variant="iconOnly ? 'ghost' : 'subtle'"
    :size="iconOnly ? 'sm' : undefined"
    @click="copy"
  />
</template>
