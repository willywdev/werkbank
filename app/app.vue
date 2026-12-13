<template>
  <UApp>
    <UHeader
      title="werkbank"
      to="/"
      :toggle="false"
    >
      <template #right>
        <UColorModeButton />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">
          Everything runs locally in your browser. Your input never leaves your device.
        </p>
      </template>
    </UFooter>
  </UApp>
</template>
