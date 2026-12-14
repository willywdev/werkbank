<script setup lang="ts">
import type { SqlLanguage } from 'sql-formatter'
import { minifySql } from '~/utils/sql'

// Input stays in memory only and is never stored.
const sql = ref('')
const mode = ref<'format' | 'minify'>('format')
const language = ref<SqlLanguage>('sql')
const keywordCase = ref<'upper' | 'lower' | 'preserve'>('upper')
const indent = ref<'2' | '4' | 'tab'>('2')

const LANGUAGES: { label: string, value: SqlLanguage }[] = [
  { label: 'Standard SQL', value: 'sql' },
  { label: 'PostgreSQL', value: 'postgresql' },
  { label: 'MySQL', value: 'mysql' },
  { label: 'MariaDB', value: 'mariadb' },
  { label: 'SQLite', value: 'sqlite' },
  { label: 'SQL Server (T-SQL)', value: 'transactsql' },
  { label: 'Oracle PL/SQL', value: 'plsql' },
  { label: 'BigQuery', value: 'bigquery' },
  { label: 'Snowflake', value: 'snowflake' },
  { label: 'Amazon Redshift', value: 'redshift' },
  { label: 'Spark', value: 'spark' },
  { label: 'DuckDB', value: 'duckdb' },
  { label: 'ClickHouse', value: 'clickhouse' }
]

// The formatter is loaded on first use, not with the page.
const formatter = shallowRef<typeof import('sql-formatter')>()
onMounted(async () => {
  formatter.value = await import('sql-formatter')
})

const result = computed<{ output: string, error?: string }>(() => {
  if (!sql.value.trim()) return { output: '' }
  if (mode.value === 'minify') return { output: minifySql(sql.value) }
  if (!formatter.value) return { output: '' }
  try {
    return {
      output: formatter.value.format(sql.value, {
        language: language.value,
        keywordCase: keywordCase.value,
        tabWidth: indent.value === '4' ? 4 : 2,
        useTabs: indent.value === 'tab'
      })
    }
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : String(e) }
  }
})
</script>

<template>
  <div class="space-y-6">
    <UCard>
      <div class="space-y-4">
        <UFormField label="SQL">
          <UTextarea
            v-model="sql"
            :rows="10"
            autoresize
            :maxrows="24"
            class="w-full font-mono"
            placeholder="select id, name from users where active = 1 order by name"
          />
        </UFormField>
        <div class="flex flex-wrap items-end gap-4">
          <UFormField label="Mode">
            <USelect
              v-model="mode"
              :items="[{ label: 'Format', value: 'format' }, { label: 'Minify', value: 'minify' }]"
              class="w-32"
            />
          </UFormField>
          <template v-if="mode === 'format'">
            <UFormField label="Dialect">
              <USelect
                v-model="language"
                :items="LANGUAGES"
                class="w-52"
              />
            </UFormField>
            <UFormField label="Keywords">
              <USelect
                v-model="keywordCase"
                :items="[{ label: 'UPPERCASE', value: 'upper' }, { label: 'lowercase', value: 'lower' }, { label: 'Unchanged', value: 'preserve' }]"
                class="w-36"
              />
            </UFormField>
            <UFormField label="Indent">
              <USelect
                v-model="indent"
                :items="[{ label: '2 spaces', value: '2' }, { label: '4 spaces', value: '4' }, { label: 'Tab', value: 'tab' }]"
                class="w-32"
              />
            </UFormField>
          </template>
        </div>
      </div>
    </UCard>

    <UAlert
      v-if="result.error"
      color="error"
      variant="subtle"
      icon="i-pixelarticons-alert"
      title="Cannot format"
      :description="result.error"
    />
    <UCard v-else-if="result.output">
      <template #header>
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-semibold text-highlighted">
            Result
          </h2>
          <CopyButton :value="result.output" />
        </div>
      </template>
      <pre class="max-h-[32rem] overflow-auto font-mono text-sm">{{ result.output }}</pre>
    </UCard>
  </div>
</template>
