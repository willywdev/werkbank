<script setup lang="ts">
import type { ToolCategory, ToolDefinition } from '~/tools/types'

const props = defineProps<{
  category: ToolCategory
  tools: ToolDefinition[]
}>()

const count = computed(() => `${props.tools.length} ${props.tools.length === 1 ? 'tool' : 'tools'}`)
</script>

<template>
  <NuxtLink
    :to="`/categories/${category.id}`"
    class="brutal-card group flex flex-col gap-4 p-5"
  >
    <span class="flex items-center justify-between gap-3">
      <UIcon
        :name="category.icon"
        class="size-5 text-muted transition-colors group-hover:text-primary"
      />
      <span class="font-mono text-xs text-dimmed">{{ count }}</span>
    </span>
    <span class="flex flex-col gap-1">
      <span class="font-display text-xl leading-tight font-semibold text-highlighted">{{ category.label }}</span>
      <span class="text-sm text-muted">{{ category.description }}</span>
    </span>
    <span class="mt-auto hidden flex-wrap gap-1.5 sm:flex">
      <kbd
        v-for="tool in tools"
        :key="tool.id"
        class="keycap"
        :title="tool.name"
      >{{ tool.code }}</kbd>
    </span>
  </NuxtLink>
</template>
