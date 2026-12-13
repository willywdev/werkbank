<script setup lang="ts">
import type { ToolColor } from '~/tools/types'
import type { ToolGroup } from '~/utils/search'

defineProps<{ group: ToolGroup }>()

// Classes as literals so Tailwind finds them at build time.
const islandClass: Record<ToolColor, string> = {
  primary: 'bg-primary/5 ring-primary/20',
  secondary: 'bg-secondary/5 ring-secondary/20',
  tertiary: 'bg-tertiary/5 ring-tertiary/20',
  quaternary: 'bg-quaternary/5 ring-quaternary/20',
  accent: 'bg-accent/5 ring-accent/20',
  info: 'bg-info/5 ring-info/20',
  success: 'bg-success/5 ring-success/20',
  warning: 'bg-warning/5 ring-warning/20'
}

const iconClass: Record<ToolColor, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  quaternary: 'text-quaternary',
  accent: 'text-accent',
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning'
}
</script>

<template>
  <UCard
    as="section"
    variant="subtle"
    :aria-labelledby="`category-${group.category.id}`"
    :ui="{ root: islandClass[group.category.color] }"
  >
    <template #header>
      <div class="flex items-center gap-2">
        <UIcon
          :name="group.category.icon"
          :class="['size-5', iconClass[group.category.color]]"
        />
        <h2
          :id="`category-${group.category.id}`"
          class="font-semibold text-highlighted"
        >
          {{ group.category.label }}
        </h2>
        <UBadge
          :label="String(group.tools.length)"
          :color="group.category.color"
          variant="soft"
          size="sm"
        />
      </div>
    </template>

    <UPageGrid>
      <UPageCard
        v-for="tool in group.tools"
        :key="tool.id"
        :title="tool.name"
        :description="tool.description"
        :icon="tool.icon"
        :to="`/tools/${tool.id}`"
        variant="subtle"
        highlight
        :highlight-color="group.category.color"
        spotlight
        :spotlight-color="group.category.color"
        :ui="{ leadingIcon: iconClass[group.category.color] }"
      />
    </UPageGrid>
  </UCard>
</template>
