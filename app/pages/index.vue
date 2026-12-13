<script setup lang="ts">
import { categories, tools } from '~/tools/registry'

const query = ref('')

const groups = computed(() => groupToolsByCategory(searchTools(tools, query.value, categories), categories))
</script>

<template>
  <UContainer>
    <UPageHeader
      title="Everyday tools"
      description="Small, useful tools for everyday tasks. Everything runs locally in your browser, with no tracking and no server."
    />

    <UPageBody>
      <UInput
        v-model="query"
        type="search"
        icon="i-lucide-search"
        placeholder="Search tools, e.g. “json”, “password” or “coordinates”"
        size="xl"
        class="w-full"
        aria-label="Search tools"
        autofocus
      />

      <UEmpty
        v-if="groups.length === 0"
        icon="i-lucide-search-x"
        title="No tool found"
        description="Try a different search term."
      />

      <ToolIsland
        v-for="group in groups"
        :key="group.category.id"
        :group="group"
      />
    </UPageBody>
  </UContainer>
</template>
