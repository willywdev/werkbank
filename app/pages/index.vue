<script setup lang="ts">
import { categories, findCategory, legacyCategories, tools, toolsInCategory } from '~/tools/registry'
import { closestTools } from '~/utils/search'

// The home page also answers /categories/<id>: an open category is part of
// this page, so the same instance stays mounted and can animate between them.
definePageMeta({
  key: 'home',
  // Switching categories on this page keeps the scroll position; show()
  // scrolls when needed. Coming from another page starts at the top.
  scrollToTop: (_to, from) => from.meta.key !== 'home',
  alias: ['/categories/:id']
})

const route = useRoute()
const router = useRouter()

const routeId = () => typeof route.params.id === 'string' ? route.params.id : undefined

// Links to categories that were renamed or split up lead to the closest current one.
const legacy = legacyCategories.get(routeId() ?? '')
if (legacy) {
  await navigateTo(`/categories/${legacy}`, { replace: true, redirectCode: 301 })
}

// The open category lives in local state so the view can change in the same
// frame as the animation starts; the URL follows right after.
const activeId = ref(legacy ?? routeId())
const active = computed(() => activeId.value ? findCategory(activeId.value) : undefined)

if (activeId.value && !active.value) {
  throw createError({ statusCode: 404, statusMessage: 'Category not found', fatal: true })
}

// Cards rise in on the first load only, not when they come back from a category.
const switched = ref(false)

const activeTools = computed(() => active.value ? toolsInCategory(active.value.id) : [])
const others = computed(() => categories.filter(category => category.id !== active.value?.id))

const query = ref('')
const search = useTemplateRef('search')
const heading = useTemplateRef('heading')
const browse = useTemplateRef('browse')

const searching = computed(() => query.value.trim().length > 0)
const results = computed(() => searchTools(tools, query.value, categories))
// Nothing matched every word: offer what comes closest instead of a dead end.
const closest = computed(() => results.value.length === 0 ? closestTools(tools, query.value, categories) : [])

useHead(() => ({
  title: active.value ? `${active.value.label} · werkbank` : 'werkbank'
}))
useSeoMeta({
  description: () => active.value
    ? `${active.value.description}: ${activeTools.value.map(tool => tool.name).join(', ')}.`
    : 'Small, useful everyday tools. Everything runs locally in your browser.'
})

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Switches the view between the overview and a category. Where the browser
 * supports view transitions, the change is animated: the card becomes the
 * heading and the remaining cards glide into place. The DOM update inside the
 * transition is synchronous state plus one render, so nothing waits on the
 * router while the page is frozen for the snapshot.
 */
async function switchTo(id: string | undefined) {
  if (id === activeId.value) {
    return
  }
  switched.value = true
  const update = async () => {
    activeId.value = id
    await nextTick()
  }
  if (!document.startViewTransition || prefersReducedMotion()) {
    await update()
    return
  }
  await document.startViewTransition(update).updateCallbackDone
}

async function show(id?: string) {
  const previous = activeId.value
  await switchTo(id)
  await router.push(id ? `/categories/${id}` : '/')

  if (id) {
    heading.value?.focus({ preventScroll: true })
    const top = browse.value?.getBoundingClientRect().top ?? 0
    if (top < 0 || top > window.innerHeight * 0.6) {
      browse.value?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }
  } else if (previous) {
    document.querySelector<HTMLElement>(`[data-category="${previous}"]`)?.focus({ preventScroll: true })
  }
}

function clearSearch() {
  query.value = ''
  search.value?.inputRef?.focus()
}

function openFromSearch(id: string) {
  query.value = ''
  show(id)
}

// Back and forward buttons change the route without show(): animate those too.
watch(() => route.fullPath, () => {
  if (route.meta.key === 'home') {
    switchTo(routeId())
  }
})

defineShortcuts({
  '/': () => search.value?.inputRef?.focus(),
  'escape': {
    usingInput: true,
    handler: () => {
      if (searching.value) {
        clearSearch()
      } else if (active.value) {
        show()
      }
    }
  }
})
</script>

<template>
  <div>
    <section class="bg-grid border-b border-default">
      <UContainer class="flex flex-col gap-5 py-12 sm:py-14">
        <p class="animate-rise font-mono text-[13px] text-dimmed">
          {{ tools.length }} tools · runs offline in your browser
        </p>
        <h1
          class="animate-rise max-w-3xl font-display text-4xl leading-[1.06] font-semibold tracking-[-0.02em] text-highlighted sm:text-5xl"
          style="animation-delay: 40ms"
        >
          Encode, convert and generate. <span class="text-primary">Nothing leaves your browser</span>
        </h1>
        <p
          class="animate-rise max-w-xl text-lg text-muted"
          style="animation-delay: 80ms"
        >
          Small tools for developers and anyone who works with data. No account, no tracking, no server.
        </p>
        <UInput
          ref="search"
          v-model="query"
          type="search"
          icon="i-pixelarticons-search"
          placeholder="Search tools"
          size="xl"
          class="animate-rise mt-2 w-full max-w-2xl"
          style="animation-delay: 120ms"
          :ui="{ base: 'h-14 border-2 border-accented bg-muted font-mono shadow-hard ring-0 focus-visible:border-primary focus-visible:ring-0 [&::-webkit-search-cancel-button]:appearance-none', trailing: 'pe-3' }"
          aria-label="Search tools"
        >
          <template #trailing>
            <UButton
              v-if="query"
              icon="i-pixelarticons-close"
              color="neutral"
              variant="link"
              aria-label="Clear search"
              title="Clear search (Esc)"
              @click="clearSearch"
            />
            <kbd
              v-else
              class="keycap"
              aria-hidden="true"
            >/</kbd>
          </template>
        </UInput>
        <PopularTasks
          class="animate-rise max-w-3xl"
          style="animation-delay: 160ms"
        />
      </UContainer>
    </section>

    <section
      ref="browse"
      aria-label="Tools"
      class="scroll-mt-4"
    >
      <UContainer class="py-10 sm:py-12">
        <template v-if="searching">
          <div class="mb-6 flex items-center justify-between gap-4">
            <p
              class="font-mono text-[13px] text-dimmed"
              role="status"
            >
              {{ results.length }} {{ results.length === 1 ? 'result' : 'results' }}
            </p>
            <UButton
              icon="i-pixelarticons-arrow-left"
              color="neutral"
              variant="outline"
              :label="active ? `Back to ${active.label}` : 'All categories'"
              @click="clearSearch"
            />
          </div>
          <div
            v-if="results.length === 0"
            class="flex flex-col gap-10"
          >
            <div class="flex flex-col gap-1">
              <p class="font-display text-xl font-semibold text-highlighted">
                No tool matches “{{ query.trim() }}”
              </p>
              <p class="text-muted">
                {{ closest.length > 0 ? 'These come closest. Or browse by category below' : 'Try another word, or browse by category below' }}
              </p>
            </div>
            <div
              v-if="closest.length > 0"
              class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <ToolCard
                v-for="tool in closest"
                :key="tool.id"
                :tool="tool"
                :meta="findCategory(tool.category)?.label"
                :accent="findCategory(tool.category)?.accent"
              />
            </div>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <CategoryCard
                v-for="category in categories"
                :key="category.id"
                :category="category"
                :tools="toolsInCategory(category.id)"
                compact
                @open="openFromSearch"
              />
            </div>
          </div>
          <TransitionGroup
            name="result"
            appear
            tag="div"
            class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <ToolCard
              v-for="tool in results"
              :key="tool.id"
              :tool="tool"
              :meta="findCategory(tool.category)?.label"
              :accent="findCategory(tool.category)?.accent"
            />
          </TransitionGroup>
        </template>

        <template v-else-if="active">
          <div
            class="flex items-start justify-between gap-4"
            :style="{ '--cat': active.accent, 'viewTransitionName': `cat-${active.id}`, 'viewTransitionClass': 'category' }"
          >
            <div class="flex items-center gap-4">
              <span class="category-tile size-12">
                <UIcon
                  :name="active.icon"
                  class="size-6"
                />
              </span>
              <div class="flex flex-col">
                <h2
                  ref="heading"
                  tabindex="-1"
                  class="font-display text-3xl leading-tight font-semibold tracking-[-0.01em] text-highlighted outline-none sm:text-4xl"
                >
                  {{ active.label }}
                </h2>
                <p class="text-muted">
                  {{ active.description }}
                </p>
                <p class="mt-1 font-mono text-xs text-dimmed">
                  {{ activeTools.length }} {{ activeTools.length === 1 ? 'tool' : 'tools' }}
                </p>
              </div>
            </div>
            <UButton
              icon="i-pixelarticons-close"
              color="neutral"
              variant="outline"
              size="lg"
              aria-label="Close category"
              title="Close (Esc)"
              @click="show()"
            />
          </div>

          <div
            class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            :style="{ '--cat': active.accent }"
          >
            <ToolCard
              v-for="(tool, index) in activeTools"
              :key="tool.id"
              :tool="tool"
              :meta="tool.category === active.id ? undefined : findCategory(tool.category)?.label"
              class="animate-rise"
              :style="{ animationDelay: `${60 + Math.min(index, 5) * 40}ms` }"
            />
          </div>

          <h3 class="mt-14 mb-4 font-mono text-[13px] text-dimmed">
            Other categories
          </h3>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <CategoryCard
              v-for="category in others"
              :key="category.id"
              :category="category"
              :tools="toolsInCategory(category.id)"
              compact
              @open="show"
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
              @open="show"
            />
          </div>
        </template>
      </UContainer>
    </section>
  </div>
</template>
