<script setup lang="ts">
import { de } from '@nuxt/ui/locale'
</script>

<template>
  <UApp :locale="de">
    <UHeader
      title="werkbank"
      to="/"
      :toggle="false"
    >
      <template #right>
        <UColorModeButton />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">
          Alles läuft lokal in deinem Browser. Eingaben verlassen dein Gerät nicht.
        </p>
      </template>
    </UFooter>
  </UApp>
</template>
