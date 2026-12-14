<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'

// Input stays in memory only and is never stored.
const mode = ref<'markdown' | 'html'>('markdown')
const tabs: TabsItem[] = [
  { label: 'Markdown → HTML', value: 'markdown', icon: 'i-pixelarticons-file-text' },
  { label: 'HTML → Markdown', value: 'html', icon: 'i-pixelarticons-code' }
]

const markdown = ref('# Hello\n\nSome **bold** text, a [link](https://example.com) and a list:\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n')
const htmlInput = ref('')
const view = ref<'preview' | 'html'>('preview')

interface Libraries {
  marked: typeof import('marked').marked
  purify: typeof import('dompurify').default
  turndown: InstanceType<typeof import('turndown')>
}

// The libraries need the DOM, so they load in the browser only.
const libs = shallowRef<Libraries>()
onMounted(async () => {
  const [{ marked }, { default: purify }, { default: TurndownService }] = await Promise.all([
    import('marked'),
    import('dompurify'),
    import('turndown')
  ])
  libs.value = {
    marked,
    purify,
    turndown: new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' })
  }
})

const html = computed(() => libs.value ? libs.value.marked.parse(markdown.value, { gfm: true, async: false }) : '')
/** Sanitized before it is shown, so scripts or event handlers in the input never run. */
const safeHtml = computed(() => libs.value ? libs.value.purify.sanitize(html.value) : '')

const convertedMarkdown = computed(() => {
  if (!libs.value || !htmlInput.value.trim()) return ''
  return libs.value.turndown.turndown(libs.value.purify.sanitize(htmlInput.value))
})
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="mode"
      :items="tabs"
      :content="false"
    />

    <template v-if="mode === 'markdown'">
      <div class="grid gap-6 lg:grid-cols-2">
        <UCard>
          <UFormField label="Markdown">
            <UTextarea
              v-model="markdown"
              :rows="18"
              autoresize
              :maxrows="40"
              class="w-full font-mono"
            />
          </UFormField>
        </UCard>
        <UCard>
          <template #header>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <UTabs
                v-model="view"
                :items="[{ label: 'Preview', value: 'preview' }, { label: 'HTML', value: 'html' }]"
                :content="false"
                size="xs"
              />
              <CopyButton
                :value="html"
                label="Copy HTML"
              />
            </div>
          </template>
          <UProgress v-if="!libs" />
          <!-- eslint-disable vue/no-v-html -- sanitized with DOMPurify above -->
          <div
            v-else-if="view === 'preview'"
            class="markdown-preview"
            v-html="safeHtml"
          />
          <!-- eslint-enable vue/no-v-html -->
          <pre
            v-else
            class="max-h-[40rem] overflow-auto font-mono text-sm whitespace-pre-wrap"
          >{{ html }}</pre>
        </UCard>
      </div>
      <p class="text-sm text-dimmed">
        GitHub Flavored Markdown with tables and task lists. Images from other websites are not loaded in the preview.
      </p>
    </template>

    <template v-else>
      <UCard>
        <UFormField label="HTML">
          <UTextarea
            v-model="htmlInput"
            :rows="10"
            autoresize
            :maxrows="30"
            class="w-full font-mono"
            placeholder="<h1>Title</h1><p>Some <strong>bold</strong> text</p>"
          />
        </UFormField>
      </UCard>
      <UCard v-if="convertedMarkdown">
        <template #header>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-semibold text-highlighted">
              Markdown
            </h2>
            <CopyButton :value="convertedMarkdown" />
          </div>
        </template>
        <pre class="max-h-[32rem] overflow-auto font-mono text-sm whitespace-pre-wrap">{{ convertedMarkdown }}</pre>
      </UCard>
    </template>
  </div>
</template>

<style scoped>
.markdown-preview {
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.markdown-preview :deep(h1),
.markdown-preview :deep(h2),
.markdown-preview :deep(h3),
.markdown-preview :deep(h4) {
  color: var(--ui-text-highlighted);
  font-weight: 600;
  margin: 1.2em 0 0.5em;
}
.markdown-preview :deep(h1) { font-size: 1.75rem; }
.markdown-preview :deep(h2) { font-size: 1.4rem; }
.markdown-preview :deep(h3) { font-size: 1.15rem; }
.markdown-preview :deep(> :first-child) { margin-top: 0; }
.markdown-preview :deep(p),
.markdown-preview :deep(ul),
.markdown-preview :deep(ol),
.markdown-preview :deep(pre),
.markdown-preview :deep(table),
.markdown-preview :deep(blockquote) { margin: 0 0 1em; }
.markdown-preview :deep(ul) { list-style: disc; padding-left: 1.5em; }
.markdown-preview :deep(ol) { list-style: decimal; padding-left: 1.5em; }
.markdown-preview :deep(a) { color: var(--ui-primary); text-decoration: underline; }
.markdown-preview :deep(code) { font-family: var(--font-mono); font-size: 0.9em; background: var(--ui-bg-elevated); padding: 0.1em 0.3em; border-radius: 3px; }
.markdown-preview :deep(pre) { background: var(--ui-bg-elevated); padding: 0.75em 1em; overflow-x: auto; border-radius: 4px; }
.markdown-preview :deep(pre code) { background: none; padding: 0; }
.markdown-preview :deep(blockquote) { border-left: 3px solid var(--ui-border-accented); padding-left: 1em; color: var(--ui-text-muted); }
.markdown-preview :deep(table) { border-collapse: collapse; }
.markdown-preview :deep(th),
.markdown-preview :deep(td) { border: 1px solid var(--ui-border); padding: 0.3em 0.7em; }
.markdown-preview :deep(hr) { border-color: var(--ui-border); margin: 1.5em 0; }
.markdown-preview :deep(img) { max-width: 100%; }
</style>
