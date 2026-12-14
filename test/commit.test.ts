import { describe, expect, it } from 'vitest'
import {
  analyze, buildDiffPrompt, buildDraftPrompt, checkHeader, cleanDescription, diffExcerpt, fileFromContent, fileKind, formatHeader,
  declarationName, headerFromModel, inferScope, looksLikeDiff, MODEL_LINE_LIMIT, parseDiff, readInput, ruleHeader, typeFromText
} from '../app/utils/commit'

const FIX_DIFF = `diff --git a/app/utils/redact.ts b/app/utils/redact.ts
index 1111111..2222222 100644
--- a/app/utils/redact.ts
+++ b/app/utils/redact.ts
@@ -10,7 +10,8 @@ export function clampBox(box: Box, page: Size): Box {
   const x = box.x
-  const w = box.w
+  // keep boxes inside the page so pdf-lib does not throw
+  const w = Math.min(box.w, page.width - x)
   return { x, w }
 }
diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml
index 3333333..4444444 100644
--- a/pnpm-lock.yaml
+++ b/pnpm-lock.yaml
@@ -1,2 +1,2 @@
-lockfileVersion: 8
+lockfileVersion: 9
`

const FEATURE_DIFF = `diff --git a/app/components/tools/RedactTool.vue b/app/components/tools/RedactTool.vue
new file mode 100644
index 0000000..1111111
--- /dev/null
+++ b/app/components/tools/RedactTool.vue
@@ -0,0 +1,3 @@
+<script setup lang="ts">
+const boxes = ref([])
+</script>
diff --git a/app/utils/redact.ts b/app/utils/redact.ts
new file mode 100644
--- /dev/null
+++ b/app/utils/redact.ts
@@ -0,0 +1,3 @@
+export function redactPage(page: Page) {
+  return page
+}
`

describe('parseDiff', () => {
  it('reads files, statuses and changed lines from git diff', () => {
    const files = parseDiff(FIX_DIFF)
    expect(files.map(f => f.path)).toEqual(['app/utils/redact.ts', 'pnpm-lock.yaml'])
    expect(files[0]).toMatchObject({ status: 'modified', contexts: ['clampBox'] })
    expect(files[0]!.added).toHaveLength(2)
    expect(files[0]!.removed).toEqual(['  const w = box.w'])
  })

  it('handles new, deleted, renamed and binary files', () => {
    const files = parseDiff(`diff --git a/old.ts b/new.ts
similarity index 100%
rename from old.ts
rename to new.ts
diff --git a/gone.js b/gone.js
deleted file mode 100644
--- a/gone.js
+++ /dev/null
@@ -1,2 +0,0 @@
-const a = 1
--- a comment starting with dashes
diff --git a/logo.png b/logo.png
new file mode 100644
Binary files /dev/null and b/logo.png differ
`)
    expect(files.map(f => [f.path, f.status, f.oldPath])).toEqual([
      ['new.ts', 'renamed', 'old.ts'],
      ['gone.js', 'deleted', undefined],
      ['logo.png', 'added', undefined]
    ])
    // A removed line that starts with "--" is content, not a new file header.
    expect(files[1]!.removed).toEqual(['const a = 1', '-- a comment starting with dashes'])
    expect(files[2]!.binary).toBe(true)
  })

  it('reads plain unified diffs without git headers', () => {
    const files = parseDiff('--- a/x.py\t2024-01-01\n+++ b/x.py\t2024-01-02\n@@ -1 +1 @@\n-print(1)\n+print(2)\n')
    expect(files).toHaveLength(1)
    expect(files[0]).toMatchObject({ path: 'x.py', added: ['print(2)'], removed: ['print(1)'] })
  })

  it('recognises diffs and keeps the message of git show as a note', () => {
    expect(looksLikeDiff(FIX_DIFF)).toBe(true)
    expect(looksLikeDiff('fixed the login bug')).toBe(false)
    const { files, note } = readInput(`commit 0123456789abcdef\nAuthor: A <a@b.c>\n\n    fix crash on empty page\n\n${FIX_DIFF}`)
    expect(files).toHaveLength(2)
    expect(note).toBe('fix crash on empty page')
  })
})

describe('classification', () => {
  it('sorts paths into kinds', () => {
    expect(fileKind('.github/workflows/deploy.yml')).toBe('ci')
    expect(fileKind('test/redact.test.ts')).toBe('test')
    expect(fileKind('src/foo.spec.js')).toBe('test')
    expect(fileKind('pkg/x_test.go')).toBe('test')
    expect(fileKind('README.md')).toBe('docs')
    expect(fileKind('package.json')).toBe('build')
    expect(fileKind('vite.config.ts')).toBe('build')
    expect(fileKind('eslint.config.mjs')).toBe('style')
    expect(fileKind('.gitignore')).toBe('chore')
    expect(fileKind('src/main.rs')).toBe('source')
  })

  it('reads the type from notes in English and German', () => {
    expect(typeFromText('feat(api): add x')).toEqual({ type: 'feat', explicit: true })
    expect(typeFromText('fixed crash when adding a file')?.type).toBe('fix')
    expect(typeFromText('Login Fehler behoben')?.type).toBe('fix')
    expect(typeFromText('neue Exportfunktion für CSV')?.type).toBe('feat')
    expect(typeFromText('renamed the helpers')?.type).toBe('refactor')
    expect(typeFromText('hello')).toBeUndefined()
  })

  it('detects a fix, ignores the lockfile and finds the scope', () => {
    const a = analyze(parseDiff(FIX_DIFF))
    expect(a.noise).toEqual([{ path: 'pnpm-lock.yaml', reason: 'lockfile' }])
    expect(a.relevant).toHaveLength(1)
    expect(a.type).toBe('fix')
    expect(a.scope).toBe('redact')
    expect(a.comments).toEqual(['keep boxes inside the page so pdf-lib does not throw'])
    expect(a.symbols.touched).toContain('clampBox')
  })

  it('detects a feature from new files and a shared scope', () => {
    const a = analyze(parseDiff(FEATURE_DIFF))
    expect(a.type).toBe('feat')
    expect(a.scope).toBe('redact')
    expect(a.symbols.added).toContain('redactPage')
    expect(ruleHeader(a).description).toBe('add redact tool')
  })

  it('treats a lockfile-only change as a dependency update', () => {
    const a = analyze(parseDiff(FIX_DIFF).slice(1))
    expect(formatHeader(ruleHeader(a))).toBe('build(deps): update dependencies')
  })

  it('lets the note decide the type but not override sure rules', () => {
    expect(analyze(parseDiff(FEATURE_DIFF), 'fix the redact tool').type).toBe('fix')
    expect(analyze(parseDiff(FEATURE_DIFF), 'perf: faster').type).toBe('perf')
    const docs = parseDiff('diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-# A\n+# B\n')
    expect(analyze(docs, 'fix typo').type).toBe('docs')
  })

  it('detects formatting-only changes and breaking removals', () => {
    const style = parseDiff('--- a/a.js\n+++ b/a.js\n@@ -1,2 +1,2 @@\n-const a=1\n-if(a){b()}\n+const a = 1\n+if (a) { b() }\n')
    expect(analyze(style).type).toBe('style')
    const breaking = analyze(parseDiff('--- a/lib.ts\n+++ b/lib.ts\n@@ -1,3 +1,1 @@\n-export function oldApi() {\n-}\n const x = 1\n'))
    expect(breaking.breaking).toEqual(['oldApi'])
    expect(formatHeader(ruleHeader(breaking))).toMatch(/^\w+(\(lib\))?!: /)
  })

  it('uses the package name in monorepos and no scope when files are unrelated', () => {
    const file = (path: string) => ({ path, status: 'modified' as const, added: ['x'], removed: [], binary: false, contexts: [] })
    expect(inferScope([file('packages/ui/src/button.ts'), file('packages/ui/src/input.ts')])).toBe('ui')
    expect(inferScope([file('src/auth/login.ts'), file('src/billing/invoice.ts'), file('src/search/index.ts')])).toBe('')
  })
})

describe('hard cap', () => {
  it('marks diffs above the line limit as too big for the model', () => {
    const lines = Array.from({ length: MODEL_LINE_LIMIT + 1 }, (_, i) => `+const v${i} = ${i}`).join('\n')
    const a = analyze(parseDiff(`--- a/big.ts\n+++ b/big.ts\n@@ -0,0 +1,${MODEL_LINE_LIMIT + 1} @@\n${lines}\n`))
    expect(a.tooBig).toBe(true)
    // Lockfiles do not count towards the limit.
    const lock = Array.from({ length: 2000 }, () => '+x').join('\n')
    expect(analyze(parseDiff(`${FIX_DIFF}--- a/yarn.lock\n+++ b/yarn.lock\n@@ -0,0 +1,2000 @@\n${lock}\n`)).tooBig).toBe(false)
  })
})

describe('prompt', () => {
  it('keeps the excerpt within budget and gives every file a share', () => {
    const big = `--- a/a.ts\n+++ b/a.ts\n@@ -0,0 +1,300 @@\n${Array.from({ length: 300 }, (_, i) => `+const line${i} = "${'x'.repeat(40)}"`).join('\n')}\n`
    const small = '--- a/b.ts\n+++ b/b.ts\n@@ -1 +1 @@\n-let b = 1\n+let b = 2\n'
    const excerpt = diffExcerpt(parseDiff(big + small), 1500)
    expect(excerpt.length).toBeLessThanOrEqual(1600)
    expect(excerpt).toContain('### b.ts\n-let b = 1\n+let b = 2')
    expect(excerpt).toMatch(/more lines/)
  })

  it('builds chats with the facts the rules found', () => {
    const a = analyze(parseDiff(FIX_DIFF), 'closes #12')
    const chat = buildDiffPrompt(a, 'closes #12')
    const user = chat.at(-1)!.content
    expect(chat[0]!.role).toBe('system')
    expect(user).toContain('Type hint: fix')
    expect(user).toContain('pnpm-lock.yaml (lockfile)')
    expect(user).toContain('+  const w = Math.min(box.w, page.width - x)')
    expect(user).not.toContain('lockfileVersion')
    expect(a.issues).toEqual(['#12'])
    expect(buildDraftPrompt(a, 'Fehler behoben')[0]!.content).toContain('translate')
  })

  it('reads files dropped instead of a diff', () => {
    const f = fileFromContent('src\\util.py', new TextEncoder().encode('def parse(x):\n    return x\n'))
    expect(f).toMatchObject({ path: 'src/util.py', status: 'provided' })
    expect(analyze([f]).symbols.added).toEqual(['parse'])
    expect(fileFromContent('a.png', new Uint8Array([137, 80, 0, 1])).binary).toBe(true)
  })
})

describe('output', () => {
  const rules = { type: 'fix' as const, confident: false, scope: 'redact', breaking: [] }

  it('cleans model output into a valid header', () => {
    expect(formatHeader(headerFromModel('feat: Added clamping of boxes.', rules)!)).toBe('feat(redact): add clamping of boxes')
    expect(formatHeader(headerFromModel('```\nfix(x): keep boxes on the page\n```', rules)!)).toBe('fix(redact): keep boxes on the page')
    expect(formatHeader(headerFromModel('Commit message: "Keep boxes on the page"', rules)!)).toBe('fix(redact): keep boxes on the page')
    expect(formatHeader(headerFromModel('feat add dark mode toggle', rules)!)).toBe('feat(redact): add dark mode toggle')
    // Sure rules keep their type.
    expect(headerFromModel('feat: x y z', { ...rules, confident: true })!.type).toBe('fix')
    expect(headerFromModel('', rules)).toBeUndefined()
    // A described problem gets the verb of its type.
    expect(formatHeader(headerFromModel('fix: Login error when password is empty', rules)!)).toBe('fix(redact): fix login error when password is empty')
  })

  it('keeps headers within 72 characters at a word boundary', () => {
    const h = headerFromModel(`fix: ${'make the redaction boxes stay inside the page '.repeat(3)}`, rules)!
    const text = formatHeader(h)
    expect(text.length).toBeLessThanOrEqual(72)
    expect(text).not.toMatch(/\s(the|and)$/)
  })

  it('normalises descriptions and checks headers', () => {
    expect(cleanDescription('We fixed the API timeout.')).toBe('fix the API timeout')
    expect(cleanDescription('Updated README')).toBe('update README')
    expect(cleanDescription('fixed upload limit, closes #42')).toBe('fix upload limit')
    expect(checkHeader('fix(redact): keep boxes on the page').every(c => c.ok)).toBe(true)
    expect(checkHeader('Fixed stuff.').filter(c => !c.ok).map(c => c.label)).toContain('type(scope): description')
  })

  it('turns a note in own words into a header without a model', () => {
    const a = analyze(parseDiff(FIX_DIFF), 'Fixed crash when a box is wider than the page.')
    expect(formatHeader(ruleHeader(a, 'Fixed crash when a box is wider than the page.'))).toBe('fix(redact): fix crash when a box is wider than the page')
    expect(formatHeader(ruleHeader(analyze([], 'added dark mode'), 'added dark mode'))).toBe('feat: add dark mode')
  })
})

describe('declarations', () => {
  it('finds declarations at the start of a line only', () => {
    expect(declarationName('export async function load(x) {')).toBe('load')
    expect(declarationName('pub(crate) fn parse(s: &str) {')).toBe('parse')
    expect(declarationName('func (s *Server) Start() error {')).toBe('Start')
    expect(declarationName('const handler = async (req) => {')).toBe('handler')
    expect(declarationName('export type CommitType = string')).toBe('CommitType')
    expect(declarationName('  def __init__(self):')).toBe('__init__')
    expect(declarationName('description: \'Rules find type and scope\'')).toBeUndefined()
  })
})
