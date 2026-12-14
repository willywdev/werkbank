<script setup lang="ts">
import { categories, findCategory, toolsInCategory } from '~/tools/registry'

const route = useRoute()
const category = findCategory(String(route.params.id))

if (!category) {
  throw createError({ statusCode: 404, statusMessage: 'Category not found', fatal: true })
}

const categoryTools = toolsInCategory(category.id)

useHead({ title: `${category.label} · werkbank` })
useSeoMeta({ description: `${category.description}. ${categoryTools.map(tool => tool.name).join(', ')}.` })
</script>

<template>
  <UContainer class="flex flex-col gap-8 py-10 sm:py-12">
    <nav
      aria-label="Categories"
      class="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul class="flex gap-2">
        <li>
          <NuxtLink
            to="/"
            class="inline-flex h-9 items-center gap-1.5 rounded-md border border-default px-3 text-sm whitespace-nowrap text-muted transition-colors hover:border-accented hover:text-highlighted"
          >
            <UIcon
              name="i-lucide-arrow-left"
              class="size-4"
            />
            All categories
          </NuxtLink>
        </li>
        <li
          v-for="entry in categories"
          :key="entry.id"
        >
          <NuxtLink
            :to="`/categories/${entry.id}`"
            :aria-current="entry.id === category.id ? 'page' : undefined"
            class="inline-flex h-9 items-center rounded-md border px-3 text-sm whitespace-nowrap transition-colors"
            :class="entry.id === category.id
              ? 'border-primary bg-elevated text-primary'
              : 'border-default text-muted hover:border-accented hover:text-highlighted'"
          >
            {{ entry.label }}
          </NuxtLink>
        </li>
      </ul>
    </nav>

    <header class="flex flex-col gap-2">
      <p class="font-mono text-[13px] text-dimmed">
        {{ categoryTools.length }} {{ categoryTools.length === 1 ? 'tool' : 'tools' }}
      </p>
      <h1 class="font-display text-4xl leading-tight font-semibold tracking-[-0.02em] text-highlighted">
        {{ category.label }}
      </h1>
      <p class="text-lg text-muted">
        {{ category.description }}
      </p>
    </header>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <ToolCard
        v-for="tool in categoryTools"
        :key="tool.id"
        :tool="tool"
      />
    </div>
  </UContainer>
</template>
