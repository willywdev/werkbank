<script setup lang="ts">
import type { ToolCategory, ToolDefinition } from '~/tools/types'

const props = defineProps<{
  category: ToolCategory
  tools: ToolDefinition[]
  /** Small one-line version, used for the other categories below an open one. */
  compact?: boolean
}>()

const emit = defineEmits<{ open: [id: string] }>()

const href = useRouter().resolve(`/categories/${props.category.id}`).href

const examples = computed(() => props.tools.slice(0, 3))

const count = computed(() => `${props.tools.length} ${props.tools.length === 1 ? 'tool' : 'tools'}`)

/** Plain clicks open the category in place; modified clicks keep the link behavior. */
function onClick(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return
  }
  event.preventDefault()
  emit('open', props.category.id)
}
</script>

<template>
  <a
    :href="href"
    :data-category="category.id"
    :style="{ '--cat': category.accent, 'viewTransitionName': `cat-${category.id}`, 'viewTransitionClass': 'category' }"
    :class="compact
      ? 'brutal-card flex items-center gap-3 p-3'
      : 'brutal-card flex flex-col gap-4 p-5'"
    @click="onClick"
  >
    <span
      class="category-tile"
      :class="compact ? 'size-8' : 'size-10'"
    >
      <UIcon
        :name="category.icon"
        class="size-6"
      />
    </span>

    <template v-if="compact">
      <span class="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-highlighted">{{ category.label }}</span>
      <span class="font-mono text-xs text-dimmed">{{ tools.length }}</span>
    </template>

    <template v-else>
      <span class="flex flex-col gap-1">
        <span class="flex items-baseline justify-between gap-3">
          <span class="font-display text-xl leading-tight font-semibold text-highlighted">{{ category.label }}</span>
          <span class="shrink-0 font-mono text-xs text-dimmed">{{ count }}</span>
        </span>
        <span class="text-sm text-muted">{{ category.description }}</span>
      </span>
      <!-- A few example tools, so it is clear what is inside before opening it. -->
      <span class="mt-auto flex flex-wrap gap-1.5">
        <span
          v-for="tool in examples"
          :key="tool.id"
          class="keycap"
        >{{ tool.name }}</span>
        <span
          v-if="tools.length > examples.length"
          class="keycap"
          :aria-label="`and ${tools.length - examples.length} more`"
        >+{{ tools.length - examples.length }}</span>
      </span>
    </template>
  </a>
</template>
