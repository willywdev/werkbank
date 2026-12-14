<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error.statusCode === 404)

useHead({ title: is404.value ? 'Page not found · werkbank' : 'Error · werkbank' })
</script>

<template>
  <UApp>
    <UError
      :error="{
        statusCode: error.statusCode,
        statusMessage: is404 ? 'Page not found' : 'Unexpected error',
        message: is404
          ? 'This page does not exist. The list of all categories might help.'
          : 'Something went wrong while loading. Please reload the page.'
      }"
      :clear="{ label: 'Back to all categories' }"
      redirect="/"
    />
  </UApp>
</template>
