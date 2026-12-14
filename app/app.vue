<template>
  <UApp>
    <header class="border-b border-default bg-ink-950">
      <UContainer class="flex h-16 items-center justify-between gap-4">
        <NuxtLink
          to="/"
          class="flex items-center gap-2.5 font-mono text-[17px] font-semibold text-highlighted"
        >
          <span
            class="inline-flex size-7 items-center justify-center rounded bg-primary text-[13px] text-inverted shadow-[2px_2px_0_#000]"
            aria-hidden="true"
          >wb</span>
          werkbank
        </NuxtLink>
        <UButton
          to="https://github.com/willywdev/werkbank"
          target="_blank"
          icon="i-pixelarticons-github"
          label="Source"
          color="neutral"
          variant="outline"
        />
      </UContainer>
    </header>

    <UMain>
      <NuxtPage />
    </UMain>

    <footer class="border-t border-default bg-ink-950">
      <UContainer class="flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-muted">
        <p>Everything runs locally in your browser. Your input never leaves your device.</p>
        <NuxtLink
          to="https://github.com/willywdev/werkbank"
          target="_blank"
          class="hover:text-highlighted"
        >
          Source on GitHub
        </NuxtLink>
      </UContainer>
    </footer>
  </UApp>
</template>
