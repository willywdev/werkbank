<script setup lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { downloadBlob } from '~/utils/download'
import { formatBytes } from '~/utils/file'
import { ENCRYPTED_EXTENSION, PBKDF2_ITERATIONS, decryptBytes, decryptText, encryptBytes, encryptText, isEncrypted } from '~/utils/encrypt'

// Everything stays in memory; neither the data nor the password is stored or sent anywhere.
const MAX_BYTES = 500 * 1024 * 1024

const kind = ref<'text' | 'file'>('text')
const kindTabs: TabsItem[] = [
  { label: 'Text', value: 'text', icon: 'i-pixelarticons-text-start-t' },
  { label: 'File', value: 'file', icon: 'i-pixelarticons-file' }
]
const direction = ref<'encrypt' | 'decrypt'>('encrypt')
const directionItems = [
  { label: 'Encrypt', value: 'encrypt' },
  { label: 'Decrypt', value: 'decrypt' }
]

const input = ref('')
const output = ref('')
const file = ref<File | null>(null)
const password = ref('')
const repeat = ref('')
const reveal = ref(false)
const busy = ref(false)
const error = ref('')
const done = ref('')

const mismatch = computed(() => direction.value === 'encrypt' && repeat.value !== '' && repeat.value !== password.value)
const ready = computed(() => password.value !== ''
  && (direction.value === 'decrypt' || repeat.value === password.value)
  && (kind.value === 'text' ? input.value.trim() !== '' : file.value !== null))

watch([kind, direction, input, file, password], () => {
  output.value = ''
  error.value = ''
  done.value = ''
})

// A file made by this tool switches to Decrypt by itself.
watch(file, async (value) => {
  if (!value) return
  const head = new Uint8Array(await value.slice(0, 64).arrayBuffer())
  direction.value = isEncrypted(head) ? 'decrypt' : 'encrypt'
})

async function run() {
  if (!ready.value) return
  busy.value = true
  error.value = ''
  done.value = ''
  try {
    if (kind.value === 'text') {
      output.value = direction.value === 'encrypt'
        ? await encryptText(input.value, password.value)
        : await decryptText(input.value, password.value)
      return
    }
    const source = file.value!
    if (source.size > MAX_BYTES) throw new Error(`The file is ${formatBytes(source.size)}; the limit is ${formatBytes(MAX_BYTES)}.`)
    const data = new Uint8Array(await source.arrayBuffer())
    if (direction.value === 'encrypt') {
      const out = await encryptBytes(data, password.value, source.name)
      downloadBlob(new Blob([out], { type: 'application/octet-stream' }), `${source.name}${ENCRYPTED_EXTENSION}`)
      done.value = `Encrypted ${formatBytes(source.size)}. The file name is stored inside, encrypted as well.`
    } else {
      const { name, data: plain } = await decryptBytes(data, password.value)
      const fallback = source.name.endsWith(ENCRYPTED_EXTENSION) ? source.name.slice(0, -ENCRYPTED_EXTENSION.length) : `${source.name}.decrypted`
      downloadBlob(new Blob([plain]), name || fallback)
      done.value = `Decrypted ${name || fallback} (${formatBytes(plain.length)}).`
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <UTabs
      v-model="kind"
      :items="kindTabs"
      :content="false"
    />

    <UCard>
      <div class="space-y-4">
        <URadioGroup
          v-model="direction"
          :items="directionItems"
          orientation="horizontal"
          variant="table"
        />

        <UFormField
          v-if="kind === 'text'"
          :label="direction === 'encrypt' ? 'Text' : 'Encrypted text'"
          :help="direction === 'decrypt' ? 'The Base64 block created by this tool. Line breaks are ignored.' : undefined"
        >
          <UTextarea
            v-model="input"
            :rows="5"
            autoresize
            class="w-full"
            :class="direction === 'decrypt' ? 'font-mono' : ''"
            :placeholder="direction === 'encrypt' ? 'Enter the text to encrypt' : 'Paste the encrypted text'"
          />
        </UFormField>
        <UFormField
          v-else
          label="File"
          :help="`Up to ${formatBytes(MAX_BYTES)}. Files ending in ${ENCRYPTED_EXTENSION} are decrypted.`"
        >
          <UFileUpload
            v-model="file"
            label="Drop a file here"
            description="any type"
            :file-image="false"
            class="w-full"
          />
        </UFormField>

        <div class="grid gap-4 md:grid-cols-2">
          <UFormField label="Password">
            <UInput
              v-model="password"
              :type="reveal ? 'text' : 'password'"
              autocomplete="new-password"
              class="w-full"
            >
              <template #trailing>
                <UButton
                  :icon="reveal ? 'i-pixelarticons-eye-closed' : 'i-pixelarticons-eye'"
                  color="neutral"
                  variant="link"
                  size="sm"
                  :aria-label="reveal ? 'Hide password' : 'Show password'"
                  @click="reveal = !reveal"
                />
              </template>
            </UInput>
          </UFormField>
          <UFormField
            v-if="direction === 'encrypt'"
            label="Repeat password"
            :error="mismatch ? 'The passwords do not match.' : undefined"
          >
            <UInput
              v-model="repeat"
              :type="reveal ? 'text' : 'password'"
              autocomplete="new-password"
              class="w-full"
            />
          </UFormField>
        </div>
        <p
          v-if="direction === 'encrypt'"
          class="text-sm text-muted"
        >
          Need a strong one? Use the <NuxtLink
            to="/tools/password"
            class="text-primary hover:underline"
          >Password Generator</NuxtLink>, for example a passphrase of five or more words.
        </p>
      </div>
      <template #footer>
        <UButton
          :icon="direction === 'encrypt' ? 'i-pixelarticons-lock' : 'i-pixelarticons-lock-open'"
          :label="direction === 'encrypt' ? 'Encrypt' : 'Decrypt'"
          :loading="busy"
          :disabled="!ready"
          @click="run"
        />
      </template>
    </UCard>

    <UCard v-if="output">
      <UFormField :label="direction === 'encrypt' ? 'Encrypted text' : 'Decrypted text'">
        <UTextarea
          :model-value="output"
          readonly
          :rows="5"
          autoresize
          class="w-full"
          :class="direction === 'encrypt' ? 'font-mono break-all' : ''"
        />
      </UFormField>
      <div class="mt-3">
        <CopyButton :value="output" />
      </div>
    </UCard>

    <UAlert
      v-if="done"
      color="success"
      variant="subtle"
      icon="i-pixelarticons-check"
      :title="done"
    />
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Something went wrong"
      :description="error"
    />

    <UCard>
      <template #header>
        <h2 class="font-semibold">
          How it works
        </h2>
      </template>
      <ul class="list-disc space-y-1 pl-5 text-sm text-muted">
        <li>
          The password is stretched into a 256-bit key with PBKDF2-SHA-256 ({{ PBKDF2_ITERATIONS.toLocaleString('en') }} rounds) and a random salt,
          so every guess costs an attacker real time. The data is then encrypted with AES-256-GCM, using the browser's built-in Web Crypto.
        </li>
        <li>GCM also detects changes: a wrong password or a damaged file gives an error, never wrong data.</li>
        <li>There is no back door and no reset. Without the password the data is lost, so store it in a password manager.</li>
        <li>Send the password on a different way than the file, for example the file by e-mail and the password by phone or messenger.</li>
        <li>The size of the encrypted data shows roughly how large the original was. The file name is encrypted along with the content.</li>
      </ul>
    </UCard>
  </div>
</template>
