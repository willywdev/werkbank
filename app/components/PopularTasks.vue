<script setup lang="ts">
import { findCategory, findTool, popularTasks } from '~/tools/registry'

defineProps<{ label?: string }>()

const tasks = popularTasks.map(task => ({
  ...task,
  accent: findCategory(findTool(task.tool)?.category ?? '')?.accent
}))
</script>

<template>
  <nav
    :aria-label="label ?? 'Popular tasks'"
    class="flex flex-wrap items-center gap-2"
  >
    <span class="me-1 font-mono text-[13px] text-dimmed">{{ label ?? 'Popular' }}</span>
    <NuxtLink
      v-for="task in tasks"
      :key="task.label"
      :to="`/tools/${task.tool}`"
      :style="{ '--cat': task.accent }"
      class="inline-flex h-8 items-center rounded-md border border-b-[3px] border-accented bg-default px-3 text-sm text-muted transition-colors duration-150 hover:border-(--cat) hover:text-highlighted focus-visible:border-(--cat) focus-visible:text-highlighted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cat) active:translate-y-px"
    >
      {{ task.label }}
    </NuxtLink>
  </nav>
</template>
