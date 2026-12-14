<script setup lang="ts">
import { decodeJwt, timeClaims, tokenTimeStatus, type TokenTimeStatus } from '~/utils/jwt'

// The token stays in memory only. It is never stored or sent anywhere.
const token = ref('')

const result = computed(() => {
  if (!token.value.trim()) return undefined
  try {
    const jwt = decodeJwt(token.value)
    return {
      jwt,
      header: JSON.stringify(jwt.header, null, 2),
      payload: JSON.stringify(jwt.payload, null, 2),
      claims: timeClaims(jwt.payload),
      status: tokenTimeStatus(jwt.payload)
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
})

const statusInfo: Record<TokenTimeStatus, { label: string, color: 'success' | 'error' | 'warning' | 'neutral' }> = {
  'valid': { label: 'Not expired', color: 'success' },
  'expired': { label: 'Expired', color: 'error' },
  'not-yet-valid': { label: 'Not yet valid', color: 'warning' },
  'no-expiry': { label: 'No expiry (exp) set', color: 'neutral' }
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'long' })
</script>

<template>
  <div class="space-y-6">
    <UAlert
      color="warning"
      variant="subtle"
      icon="i-pixelarticons-shield-off"
      title="The signature is not verified"
      description="This tool only decodes the header and payload. Anyone can create a token with any content, so never trust decoded claims without verifying the signature on your server."
    />

    <UCard>
      <UFormField
        label="JWT"
        help="Decoded locally; the token is not stored or sent anywhere."
      >
        <UTextarea
          v-model="token"
          :rows="4"
          autoresize
          class="w-full font-mono"
          placeholder="eyJhbGciOi…"
        />
      </UFormField>
    </UCard>

    <UAlert
      v-if="result?.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot decode the token"
      :description="result.error"
    />

    <template v-else-if="result?.jwt">
      <UAlert
        v-if="String(result.jwt.header.alg).toLowerCase() === 'none'"
        color="error"
        variant="subtle"
        icon="i-pixelarticons-warning-box"
        title="Unsigned token (alg: none)"
        description="This token has no signature at all. Servers must reject it."
      />

      <div class="grid gap-6 lg:grid-cols-2">
        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-semibold text-highlighted">
                Header
              </h2>
              <CopyButton :value="result.header" />
            </div>
          </template>
          <pre class="overflow-x-auto font-mono text-sm">{{ result.header }}</pre>
        </UCard>

        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-semibold text-highlighted">
                Payload
              </h2>
              <CopyButton :value="result.payload" />
            </div>
          </template>
          <pre class="overflow-x-auto font-mono text-sm">{{ result.payload }}</pre>
        </UCard>
      </div>

      <UCard>
        <template #header>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="font-semibold text-highlighted">
              Time claims
            </h2>
            <UBadge
              :color="statusInfo[result.status].color"
              variant="soft"
              :label="statusInfo[result.status].label"
            />
          </div>
        </template>
        <dl
          v-if="result.claims.length"
          class="grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]"
        >
          <template
            v-for="claim in result.claims"
            :key="claim.name"
          >
            <dt class="text-sm text-muted">
              {{ claim.label }} ({{ claim.name }})
            </dt>
            <dd class="text-sm">
              {{ dateFormat.format(claim.date) }}
            </dd>
          </template>
        </dl>
        <p
          v-else
          class="text-sm text-muted"
        >
          The payload contains no iat, nbf or exp claims.
        </p>
      </UCard>

      <UFormField label="Signature (Base64URL, not verified)">
        <UInput
          :model-value="result.jwt.signature || '(empty)'"
          readonly
          class="w-full font-mono"
        />
      </UFormField>
    </template>
  </div>
</template>
