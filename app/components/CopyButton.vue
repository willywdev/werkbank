<script setup lang="ts">
const props = withDefaults(defineProps<{
  value: string
  label?: string
}>(), {
  label: 'Copy'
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
      icon: 'i-lucide-circle-alert'
    })
  }
}

onBeforeUnmount(() => clearTimeout(resetTimer))
</script>

<template>
  <UButton
    :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
    :label="copied ? 'Copied' : label"
    :disabled="!value"
    color="neutral"
    variant="subtle"
    @click="copy"
  />
</template>
