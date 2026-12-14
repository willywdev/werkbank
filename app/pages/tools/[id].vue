<script setup lang="ts">
import { findCategory, findTool } from '~/tools/registry'

// Rebuild the page when navigating from one tool to another.
definePageMeta({ key: route => route.fullPath })

const route = useRoute()
const tool = findTool(String(route.params.id))

if (!tool) {
  throw createError({ statusCode: 404, statusMessage: 'Tool not found', fatal: true })
}

const category = findCategory(tool.category)
const ToolComponent = defineAsyncComponent(tool.component)

useHead({ title: `${tool.name} · werkbank` })
useSeoMeta({ description: tool.description })
</script>

<template>
  <UContainer class="flex flex-col gap-8 py-10 sm:py-12">
    <nav
      aria-label="Breadcrumb"
      class="font-mono text-[13px] text-dimmed"
    >
      <ol class="flex flex-wrap items-center gap-2">
        <li>
          <NuxtLink
            to="/"
            class="hover:text-highlighted"
          >Home</NuxtLink>
        </li>
        <li
          v-if="category"
          class="flex items-center gap-2"
        >
          <span aria-hidden="true">/</span>
          <NuxtLink
            :to="`/categories/${category.id}`"
            class="hover:text-highlighted"
          >{{ category.label }}</NuxtLink>
        </li>
        <li class="flex items-center gap-2">
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            class="text-muted"
          >{{ tool.name }}</span>
        </li>
      </ol>
    </nav>

    <header class="flex flex-col gap-3 border-b border-default pb-8">
      <kbd class="keycap self-start text-primary">{{ tool.code }}</kbd>
      <h1 class="font-display text-4xl leading-tight font-semibold tracking-[-0.02em] text-highlighted">
        {{ tool.name }}
      </h1>
      <p class="max-w-3xl text-lg text-muted">
        {{ tool.description }}
      </p>
    </header>

    <component :is="ToolComponent" />
  </UContainer>
</template>
