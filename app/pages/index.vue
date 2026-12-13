<script setup lang="ts">
import { categories, tools } from '~/tools/registry'

const query = ref('')

const groups = computed(() => groupToolsByCategory(searchTools(tools, query.value, categories), categories))
</script>

<template>
  <UContainer>
    <UPageHeader
      title="werkbank"
      description="Kleine, nützliche Werkzeuge für den Alltag. Alles läuft lokal im Browser, ohne Tracking und ohne Server."
    />

    <UPageBody>
      <UInput
        v-model="query"
        type="search"
        icon="i-lucide-search"
        placeholder="Werkzeug suchen, z. B. „json“, „passwort“ oder „koordinaten“"
        size="xl"
        class="w-full"
        aria-label="Werkzeuge durchsuchen"
        autofocus
      />

      <UEmpty
        v-if="groups.length === 0"
        icon="i-lucide-search-x"
        title="Kein Werkzeug gefunden"
        description="Versuch es mit einem anderen Suchbegriff."
      />

      <ToolIsland
        v-for="group in groups"
        :key="group.category.id"
        :group="group"
      />
    </UPageBody>
  </UContainer>
</template>
