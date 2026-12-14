<script setup lang="ts">
import type { ToolDefinition } from '~/tools/types'

defineProps<{
  tool: ToolDefinition
  /** Shown above the name, e.g. the category in search results. */
  meta?: string
  /** Category color for hover states. */
  accent?: string
}>()
</script>

<template>
  <NuxtLink
    :to="`/tools/${tool.id}`"
    :style="accent ? { '--cat': accent } : undefined"
    class="brutal-card flex min-h-36 flex-col gap-3 p-5"
  >
    <span class="flex items-center justify-between gap-3">
      <kbd class="keycap">{{ tool.code }}</kbd>
      <span
        v-if="meta"
        class="truncate font-mono text-xs text-dimmed"
      >{{ meta }}</span>
    </span>
    <span class="font-display text-lg leading-tight font-semibold text-highlighted">{{ tool.name }}</span>
    <span class="text-sm text-muted">{{ tool.description }}</span>
  </NuxtLink>
</template>
