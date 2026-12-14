<script setup lang="ts">
import { categories, findCategory, tools, toolsInCategory } from '~/tools/registry'

const query = ref('')
const search = useTemplateRef('search')

const searching = computed(() => query.value.trim().length > 0)
const results = computed(() => searchTools(tools, query.value, categories))

defineShortcuts({
  '/': () => search.value?.inputRef?.focus()
})
</script>

<template>
  <div>
    <section class="bg-grid border-b border-default">
      <UContainer class="flex flex-col gap-5 py-14 sm:py-16">
        <p class="font-mono text-[13px] text-dimmed">
          {{ tools.length }} tools · runs offline in your browser
        </p>
        <h1 class="max-w-3xl font-display text-4xl leading-[1.06] font-semibold tracking-[-0.02em] text-highlighted sm:text-5xl">
          Encode, convert and generate. <span class="text-primary">Nothing leaves your browser</span>
        </h1>
        <p class="max-w-xl text-lg text-muted">
          Small tools for developers and anyone who works with data. No account, no tracking, no server.
        </p>
        <UInput
          ref="search"
          v-model="query"
          type="search"
          icon="i-lucide-search"
          placeholder="Search tools"
          size="xl"
          class="mt-2 w-full max-w-2xl"
          :ui="{ base: 'h-14 border-2 border-accented bg-muted font-mono shadow-hard ring-0 focus-visible:border-primary focus-visible:ring-0', trailing: 'pe-3' }"
          aria-label="Search tools"
        >
          <template #trailing>
            <kbd
              class="keycap"
              aria-hidden="true"
            >/</kbd>
          </template>
        </UInput>
      </UContainer>
    </section>

    <UContainer class="py-10 sm:py-12">
      <template v-if="searching">
        <p
          class="mb-6 font-mono text-[13px] text-dimmed"
          role="status"
        >
          {{ results.length }} {{ results.length === 1 ? 'result' : 'results' }}
        </p>
        <UEmpty
          v-if="results.length === 0"
          icon="i-lucide-search-x"
          title="No tool found"
          description="Try a different search term"
        />
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ToolCard
            v-for="tool in results"
            :key="tool.id"
            :tool="tool"
            :meta="findCategory(tool.category)?.label"
          />
        </div>
      </template>

      <template v-else>
        <h2 class="mb-6 font-display text-xl font-semibold text-highlighted">
          Categories
        </h2>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CategoryCard
            v-for="category in categories"
            :key="category.id"
            :category="category"
            :tools="toolsInCategory(category.id)"
          />
        </div>
      </template>
    </UContainer>
  </div>
</template>
