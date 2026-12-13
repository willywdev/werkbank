<script setup lang="ts">
import { categories, findTool } from '~/tools/registry'

// Beim Wechsel zwischen zwei Tools die Seite neu aufbauen.
definePageMeta({ key: route => route.fullPath })

const route = useRoute()
const tool = findTool(String(route.params.id))

if (!tool) {
  throw createError({ statusCode: 404, statusMessage: 'Werkzeug nicht gefunden', fatal: true })
}

const category = categories.find(entry => entry.id === tool.category)
const ToolComponent = defineAsyncComponent(tool.component)

useHead({ title: `${tool.name} · werkbank` })
useSeoMeta({ description: tool.description })
</script>

<template>
  <UContainer>
    <UPageHeader
      :title="tool.name"
      :description="tool.description"
      :headline="category?.label"
      :links="[{ label: 'Alle Werkzeuge', icon: 'i-lucide-arrow-left', to: '/', color: 'neutral', variant: 'subtle' }]"
    />

    <UPageBody>
      <component :is="ToolComponent" />
    </UPageBody>
  </UContainer>
</template>
