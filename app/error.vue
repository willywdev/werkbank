<script setup lang="ts">
import { de } from '@nuxt/ui/locale'
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error.statusCode === 404)

useHead({ title: is404.value ? 'Seite nicht gefunden · werkbank' : 'Fehler · werkbank' })
</script>

<template>
  <UApp :locale="de">
    <UError
      :error="{
        statusCode: error.statusCode,
        statusMessage: is404 ? 'Seite nicht gefunden' : 'Unerwarteter Fehler',
        message: is404
          ? 'Diese Seite gibt es nicht. Vielleicht hilft die Übersicht aller Werkzeuge weiter.'
          : 'Beim Laden ist etwas schiefgegangen. Bitte lade die Seite neu.'
      }"
      :clear="{ label: 'Zur Übersicht' }"
      redirect="/"
    />
  </UApp>
</template>
