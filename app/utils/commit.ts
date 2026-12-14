/**
 * Turns a diff, a few changed files or a short note into a Conventional Commit
 * message. The rules here do the reliable part (which files changed, type,
 * scope, breaking changes, a compact excerpt of the diff); a small language
 * model only has to phrase the description. Without the model, the rules
 * produce a usable message on their own.
 */
import { isIgnored, looksBinary } from './bundle'

export const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'] as const
export type CommitType = typeof COMMIT_TYPES[number]

export const TYPE_LABELS: Record<CommitType, string> = {
  feat: 'New feature',
  fix: 'Bug fix',
  docs: 'Documentation',
  style: 'Formatting',
  refactor: 'Refactoring',
  perf: 'Performance',
  test: 'Tests',
  build: 'Build & dependencies',
  ci: 'CI',
  chore: 'Maintenance',
  revert: 'Revert'
}

/** Input the tool accepts at all; a pasted diff or the files together. */
export const INPUT_HARD_LIMIT = 1_000_000
/** Above this the diff is too big to summarise well: the user writes a draft and the model improves it. */
export const MODEL_LINE_LIMIT = 400
export const MODEL_FILE_LIMIT = 30
/** Characters of diff excerpt in the prompt, about 1,200 tokens. */
export const EXCERPT_BUDGET = 4000
/** Longest header git tools show without cutting it. */
export const HEADER_MAX = 72

export type FileStatus = 'added' | 'deleted' | 'modified' | 'renamed' | 'provided'

export interface ChangedFile {
  path: string
  oldPath?: string
  status: FileStatus
  added: string[]
  removed: string[]
  binary: boolean
  /** Function or class names from the hunk headers (`@@ … @@ function foo`). */
  contexts: string[]
}

export interface Analysis {
  files: ChangedFile[]
  /** Files that carry meaning: no lockfiles, build output or binaries. */
  relevant: ChangedFile[]
  noise: { path: string, reason: string }[]
  additions: number
  deletions: number
  /** Changed lines in relevant files: the measure for the hard cap. */
  relevantLines: number
  type: CommitType
  /** False when the rules had to guess; the model may then pick the type. */
  confident: boolean
  typeReason: string
  scope: string
  /** Exported symbols that were removed: a breaking change. */
  breaking: string[]
  /** Functions, classes and other declarations added or changed. */
  symbols: { added: string[], removed: string[], touched: string[] }
  comments: string[]
  issues: string[]
  tooBig: boolean
}

// ---------------------------------------------------------------- parsing

/** True when the text looks like `git diff`, `git show` or a patch file. */
export function looksLikeDiff(text: string): boolean {
  return /^diff --git /m.test(text) || (/^--- \S/m.test(text) && /^\+\+\+ \S/m.test(text)) || /^@@ -\d+(,\d+)? \+\d+(,\d+)? @@/m.test(text)
}

function stripPrefix(path: string): string {
  const p = path.trim().replace(/^"(.*)"$/, '$1').split('\t')[0]!
  return p.replace(/^[ab]\//, '')
}

/** Parses a unified diff (git or plain) into files with their added and removed lines. */
export function parseDiff(text: string): ChangedFile[] {
  const files: ChangedFile[] = []
  let file: ChangedFile | undefined
  let oldLeft = 0
  let newLeft = 0
  const start = (path: string): ChangedFile => {
    file = { path, status: 'modified', added: [], removed: [], binary: false, contexts: [] }
    files.push(file)
    return file
  }
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (oldLeft > 0 || newLeft > 0) {
      // Inside a hunk: the counts decide what a line is, so `+++` or `---` in code is not a header.
      const f = file!
      if (line.startsWith('+')) {
        f.added.push(line.slice(1))
        newLeft--
        continue
      }
      if (line.startsWith('-')) {
        f.removed.push(line.slice(1))
        oldLeft--
        continue
      }
      if (line.startsWith(' ') || line === '') {
        oldLeft--
        newLeft--
        continue
      }
      if (line.startsWith('\\')) continue
      oldLeft = newLeft = 0
    }
    let m: RegExpExecArray | null
    if ((m = /^diff --git (?:"?a\/)?(.+?)"? (?:"?b\/)?(.+?)"?$/.exec(line))) {
      start(m[2]!)
      if (m[1] !== m[2]) file!.oldPath = m[1]
    } else if ((m = /^--- (.+)$/.exec(line))) {
      const path = stripPrefix(m[1]!)
      if (!file || file.added.length || file.removed.length) start(path)
      if (path === '/dev/null') file!.status = 'added'
    } else if ((m = /^\+\+\+ (.+)$/.exec(line))) {
      const path = stripPrefix(m[1]!)
      const f = file ?? start(path)
      if (path === '/dev/null') f.status = 'deleted'
      else f.path = path
    } else if (!file) {
      continue
    } else if (/^new file mode/.test(line)) {
      file.status = 'added'
    } else if (/^deleted file mode/.test(line)) {
      file.status = 'deleted'
    } else if ((m = /^rename from (.+)$/.exec(line))) {
      file.oldPath = m[1]
      file.status = 'renamed'
    } else if ((m = /^rename to (.+)$/.exec(line))) {
      file.path = m[1]!
      file.status = 'renamed'
    } else if (/^Binary files .* differ$/.test(line) || line === 'GIT binary patch') {
      file.binary = true
    } else if ((m = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@ ?(.*)$/.exec(line))) {
      oldLeft = m[1] === undefined ? 1 : Number(m[1])
      newLeft = m[2] === undefined ? 1 : Number(m[2])
      const name = declarationName(m[3] ?? '')
      if (name && !file.contexts.includes(name)) file.contexts.push(name)
    }
  }
  for (const f of files) {
    if (f.oldPath && f.oldPath !== f.path && f.status === 'modified') f.status = 'renamed'
    if (f.oldPath === f.path) delete f.oldPath
  }
  return files
}

/** Files the user dropped instead of a diff: the exact change is unknown, the content is context. */
export function fileFromContent(path: string, bytes: Uint8Array): ChangedFile {
  const binary = looksBinary(bytes)
  return {
    path: path.replace(/\\/g, '/'),
    status: 'provided',
    added: binary ? [] : new TextDecoder().decode(bytes).replace(/\r\n?/g, '\n').split('\n'),
    removed: [],
    binary,
    contexts: []
  }
}

// ---------------------------------------------------------------- noise

const LOCKFILES = [
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'npm-shrinkwrap.json', 'Cargo.lock', 'Gemfile.lock',
  'composer.lock', 'poetry.lock', 'Pipfile.lock', 'uv.lock', 'go.sum', 'mix.lock', 'pubspec.lock', 'Podfile.lock', 'flake.lock', 'packages.lock.json'
]
const BUILD_OUTPUT = [
  'node_modules/', 'dist/', 'build/', 'out/', '.output/', '.nuxt/', '.next/', '.svelte-kit/', 'coverage/', '__pycache__/', 'target/',
  '.turbo/', '.cache/', 'vendor/', '*.min.js', '*.min.css', '*.map', '*.pyc', '*.class', '*.o', '*.so', '*.dll', '*.exe', '.DS_Store'
]

/** Why a file says nothing about the change, or undefined when it does. */
export function noiseReason(file: ChangedFile): string | undefined {
  if (isIgnored(file.path, LOCKFILES)) return 'lockfile'
  if (isIgnored(file.path, BUILD_OUTPUT)) return 'build output'
  if (file.binary) return 'binary'
  if (/\.snap$|__snapshots__\//.test(file.path)) return 'snapshot'
  if (/(^|\/)(generated|__generated__)\//.test(file.path) || /\.(generated|gen)\.\w+$/.test(file.path)) return 'generated'
  return undefined
}

// ---------------------------------------------------------------- classification

type FileKind = 'docs' | 'test' | 'ci' | 'build' | 'chore' | 'style' | 'source'

export function fileKind(path: string): FileKind {
  const p = path.toLowerCase()
  const name = p.split('/').pop()!
  if (/^\.github\/(workflows\/|dependabot\.ya?ml$)|^\.gitlab-ci\.yml$|^\.circleci\/|^jenkinsfile$|azure-pipelines|^\.travis\.yml$|^\.buildkite\/|^\.drone\.yml$|^bitbucket-pipelines\.yml$/.test(p)) return 'ci'
  if (/(^|\/)(tests?|__tests__|spec|e2e|cypress|playwright)\//.test(p) || /\.(test|spec)\.\w+$|_test\.(go|py|rs)$|(^|\/)test_[^/]+\.py$|tests?\.(rs|php)$/.test(p)) return 'test'
  if (/\.(md|mdx|rst|adoc|txt)$/.test(name) || /(^|\/)docs?\//.test(p) || /^(license|licence|changelog|authors|contributing|readme|notice)(\.|$)/.test(name)) return 'docs'
  if (/^(package\.json|cargo\.toml|pyproject\.toml|setup\.py|setup\.cfg|requirements[\w.-]*\.txt|go\.mod|gemfile|composer\.json|pom\.xml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|makefile|cmakelists\.txt|dockerfile|docker-compose\.ya?ml|compose\.ya?ml|\.npmrc|\.nvmrc|pnpm-workspace\.yaml|deno\.json|bunfig\.toml)$/.test(name)
    || /^(vite|webpack|rollup|esbuild|tsup|babel|nuxt|next|svelte|astro|turbo)\.config\.\w+$/.test(name) || /^tsconfig[\w.-]*\.json$/.test(name)) return 'build'
  if (/^\.(prettierrc|editorconfig|stylelintrc)|^(\.?eslint(rc)?|prettier|stylelint|biome)(\.config)?\.\w+$|^\.eslintrc$|^biome\.json$/.test(name)) return 'style'
  if (/^\.(gitignore|gitattributes|dockerignore|env\.example)$|^renovate\.json|^\.vscode\/|^\.idea\//.test(name) || /^\.github\//.test(p)) return 'chore'
  return 'source'
}

const TEXT_HINTS: [CommitType, RegExp][] = [
  ['revert', /\b(revert(s|ed|ing)?|rückgängig|zurückgesetzt)\b/],
  ['fix', /\b(fix(e[sd]|ing)?|bug(s|fix)?|hotfix|crash(es|ed)?|error|broken|issue|wrong|incorrect|prevent(s|ed)?|resolve[sd]?|regression|behoben|behebe[n]?|fehler\w*|korrigier\w*|repariert?|kaputt|absturz|abstürz\w*|falsch\w*)\b/],
  ['perf', /\b(perf|performance|faster|speed(s|ed)? up|optimi[sz](e[sd]?|ing|ation)|cach(e|ing)|schneller|beschleunig\w*|optimier\w*|leistung)\b/],
  ['refactor', /\b(refactor(s|ed|ing)?|remov(e|es|ed|ing)|delet(e|es|ed|ing)|entfernt?|gelöscht|restructur\w*|rename[sd]?|extract(s|ed)?|clean(ed)? ?up|simplif(y|ies|ied)|umbenann\w*|umbenenn\w*|verschoben|aufgeräumt|aufräum\w*|vereinfach\w*|umstruktur\w*|refaktor\w*)\b/],
  ['docs', /\b(docs?|readme|documentation|typo|dokumentation|doku|kommentar\w*)\b/],
  ['test', /\b(tests?|unit tests?|spec|coverage|testfall|testfälle|getestet)\b/],
  ['style', /\b(format(ting|ted)?|lint(ing)?|whitespace|prettier|indentation|formatierung|einrückung)\b/],
  ['build', /\b(dependenc(y|ies)|deps|bump(s|ed)?|upgrade[sd]?|abhängigkeit\w*)\b/],
  ['ci', /\b(ci|pipeline|workflows?|github actions)\b/],
  ['feat', /\b(add(s|ed|ing)?|new|support(s|ed)?|implement(s|ed)?|introduc(e|es|ed)|allow(s|ed)?|enable[sd]?|create[sd]?|feature|hinzu\w*|neue?[nrs]?|unterstütz\w*|implementier\w*|ermöglich\w*|erstell\w*|eingebaut|einbau\w*)\b/],
  ['chore', /\b(chore|housekeeping|wartung)\b/]
]

/** Type a note or draft asks for: an explicit `type:` prefix wins, then the first matching keyword. */
export function typeFromText(text: string): { type: CommitType, explicit: boolean } | undefined {
  const t = text.trim().toLowerCase()
  if (!t) return undefined
  const prefix = /^(\w+)(\([^)]*\))?!?:/.exec(t)
  if (prefix && (COMMIT_TYPES as readonly string[]).includes(prefix[1]!)) return { type: prefix[1] as CommitType, explicit: true }
  // The first words weigh most: "fix crash when adding a file" is a fix, not a feature.
  const firstWords = t.split(/\s+/).slice(0, 3).join(' ')
  for (const part of [firstWords, t]) {
    let best: { type: CommitType, at: number } | undefined
    for (const [type, re] of TEXT_HINTS) {
      const m = re.exec(part)
      if (m && (!best || m.index < best.at)) best = { type, at: m.index }
    }
    if (best) return { type: best.type, explicit: false }
  }
  return undefined
}

const MODIFIERS = String.raw`^\s*(?:(?:export|default|declare|pub(?:\([^)]*\))?|public|private|protected|internal|static|abstract|final|async|override|open|data|sealed|inline|unsafe|extern|const(?=\s+fn))\s+)*`
const DECLARATION_RE = [
  // Keywords only at the start of a line (after modifiers), so "type and scope" in a string is no declaration.
  new RegExp(`${MODIFIERS}(?:function\\*?|def|fn|func|class|interface|type|enum|struct|trait|module|record|protocol)\\s+(?:\\([^)]*\\)\\s*)?([A-Za-z_$][\\w$]*)`),
  new RegExp(`${MODIFIERS}(?:const|let|var|val)\\s+([A-Za-z_$][\\w$]*)\\s*(?::[^=]+)?=\\s*(?:async\\s+)?(?:function\\b|\\([^)]*\\)\\s*(?::[^=]+)?=>|[A-Za-z_$][\\w$]*\\s*=>)`),
  /^\s*(?:public|private|protected|static|async|override|\s)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::\s*[\w<>[\]|, ]+)?\s*\{\s*$/
]
const NOT_NAMES = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'else', 'with', 'new', 'await', 'typeof', 'constructor'])

/** Name of the function, class or similar declared on a line. */
export function declarationName(line: string): string | undefined {
  for (const re of DECLARATION_RE) {
    const name = re.exec(line)?.[1]
    if (name && !NOT_NAMES.has(name)) return name
  }
  return undefined
}

function isExported(line: string): boolean {
  return /^\s*(export\s|pub(\(crate\))?\s|module\.exports|exports\.)/.test(line)
}

const COMMENT_RE = /^\s*(?:\/\/+|#(?![!\s]*(?:include|define|if|endif|pragma|region|endregion)\b)|\/\*+|\*(?!\/)|<!--|--(?!-))\s*(.+?)\s*(?:\*\/|-->)?\s*$/

/** Added comments with a few words: they often say what a change is for. */
function addedComments(files: ChangedFile[]): string[] {
  const out: string[] = []
  for (const f of files) {
    if (f.status === 'provided' || fileKind(f.path) === 'docs') continue
    for (const line of f.added) {
      const text = COMMENT_RE.exec(line)?.[1]
      if (text && text.split(/\s+/).length >= 3 && !/^(eslint|@ts-|prettier|type:|noqa|pylint|istanbul|c8 )/i.test(text) && !out.includes(text)) out.push(text)
    }
  }
  return out.slice(0, 6)
}

const normalise = (line: string) => line.replace(/\s+/g, '')

/** Added and removed lines are the same apart from whitespace. */
function formattingOnly(files: ChangedFile[]): boolean {
  const added = files.flatMap(f => f.added).map(normalise).filter(Boolean).sort()
  const removed = files.flatMap(f => f.removed).map(normalise).filter(Boolean).sort()
  if (added.length + removed.length === 0) return false
  return added.join('\n') === removed.join('\n')
}

const FIX_PATTERNS = /(\?\.|\?\?|!==?|===?\s*(null|undefined|nil|None)|\bif\s*\(?\s*!|\btry\b|\bcatch\b|\bexcept\b|Math\.(min|max)|\bclamp\b|\bis None\b|\.length\s*[<>]=?|\breturn\s*;|\bthrow\b|\bguard\b)/

function inferType(analysis: Omit<Analysis, 'type' | 'confident' | 'typeReason' | 'scope'>, hint?: { type: CommitType, explicit: boolean }): { type: CommitType, confident: boolean, reason: string } {
  const { relevant, noise } = analysis
  if (hint?.explicit) return { type: hint.type, confident: true, reason: 'given in your note' }
  if (!relevant.length) {
    if (noise.some(n => n.reason === 'lockfile')) return { type: 'build', confident: true, reason: 'only lockfiles changed' }
    if (hint) return { type: hint.type, confident: true, reason: 'from your note' }
    return { type: 'chore', confident: false, reason: 'no file with meaningful changes' }
  }
  if (hint?.type === 'revert') return { type: 'revert', confident: true, reason: 'your note mentions a revert' }

  // Only comments changed: documentation in the code.
  const changed = relevant.flatMap(f => f.status === 'provided' ? [] : [...f.added, ...f.removed]).filter(l => l.trim())
  if (changed.length && changed.every(l => COMMENT_RE.test(l))) return { type: 'docs', confident: true, reason: 'only comments changed' }

  const kinds = new Set(relevant.map(f => fileKind(f.path)))
  const only = (kind: FileKind) => kinds.size === 1 && kinds.has(kind)
  if (only('docs')) return { type: 'docs', confident: true, reason: 'only documentation changed' }
  if (only('test')) return { type: 'test', confident: true, reason: 'only tests changed' }
  if (only('ci')) return { type: 'ci', confident: true, reason: 'only CI configuration changed' }
  if (only('style')) return { type: 'style', confident: true, reason: 'only formatter or linter settings changed' }
  if ([...kinds].every(k => k === 'build' || k === 'chore') && kinds.has('build')) return { type: 'build', confident: true, reason: 'only build files and dependencies changed' }
  if (only('chore')) return { type: 'chore', confident: true, reason: 'only repository settings changed' }
  if (!kinds.has('source') && !kinds.has('test') && kinds.has('build')) return { type: 'build', confident: false, reason: 'build files changed, with CI or docs alongside' }

  const code = relevant.filter(f => fileKind(f.path) === 'source' || fileKind(f.path) === 'test')
  if (code.length && code.every(f => f.status === 'renamed' && !f.added.length && !f.removed.length)) return { type: 'refactor', confident: true, reason: 'files were only moved or renamed' }
  if (code.some(f => f.status !== 'provided') && formattingOnly(code)) return { type: 'style', confident: true, reason: 'only whitespace and formatting changed' }

  // A note from the author knows the intent better than any rule on the diff.
  if (hint) return { type: hint.type, confident: true, reason: 'from your note' }

  const source = relevant.filter(f => fileKind(f.path) === 'source')
  if (source.some(f => f.status === 'added')) return { type: 'feat', confident: false, reason: 'new source files were added' }
  if (source.every(f => f.status === 'deleted')) return { type: 'refactor', confident: false, reason: 'source files were removed' }
  if (analysis.comments.some(c => /\b(fix|bug|workaround|hack|regression)\b/i.test(c))) return { type: 'fix', confident: false, reason: 'an added comment mentions a fix' }
  const added = source.reduce((n, f) => n + f.added.length, 0)
  const removed = source.reduce((n, f) => n + f.removed.length, 0)
  const { symbols } = analysis
  if (symbols.added.length && added > removed * 1.5) return { type: 'feat', confident: false, reason: `adds ${symbols.added.slice(0, 2).join(', ')}` }
  if (added + removed <= 24 && source.flatMap(f => f.added).some(l => FIX_PATTERNS.test(l))) return { type: 'fix', confident: false, reason: 'small change that adds checks or conditions' }
  if (removed > added * 2) return { type: 'refactor', confident: false, reason: 'mostly removes code' }
  if (added > removed * 3) return { type: 'feat', confident: false, reason: 'mostly adds code' }
  return { type: added + removed <= 24 ? 'fix' : 'refactor', confident: false, reason: 'changes existing code' }
}

// ---------------------------------------------------------------- scope

const GENERIC_SEGMENTS = new Set([
  'src', 'app', 'apps', 'lib', 'libs', 'packages', 'pkg', 'internal', 'cmd', 'source', 'sources', 'main', 'java', 'kotlin', 'com', 'org',
  'components', 'component', 'utils', 'util', 'helpers', 'helper', 'tools', 'pages', 'views', 'public', 'assets', 'static', 'common', 'shared',
  'index', 'mod', 'init', '__init__', 'test', 'tests', '__tests__', 'spec', 'specs', 'e2e', 'scripts', 'modules', 'types', 'resources', 'res',
  'docs', 'doc', 'github', 'workflows', 'styles', 'css', 'js', 'ts', 'readme', 'package', 'config', 'default', 'base'
])

/** Words a path is about: folders below the generic ones and the file name without suffixes like Tool or .test. */
function scopeTokens(path: string): string[] {
  const segments = path.toLowerCase().split('/')
  const name = segments.pop()!
  const stem = name.replace(/^\./, '').replace(/\.[^.]+$/, '').replace(/[._-](test|spec|stories|story|d|module|config)$/, '')
  const words = [...segments, stem]
    .map(s => s.replace(/(tool|view|page|screen|component|controller|service|worker|handler|store|hook|utils?)$/, '').replace(/^use(?=[a-z])/, '').replace(/^[._-]+|[._-]+$/g, ''))
    .filter(s => s.length > 1 && !GENERIC_SEGMENTS.has(s) && /^[a-z0-9][a-z0-9._-]*$/.test(s))
  // packages/<name>/… in a monorepo: the package name is the scope.
  const pkg = /^(?:packages|apps|libs|services|modules|crates)\/([^/]+)\//.exec(path.toLowerCase())?.[1]
  return [...new Set(pkg ? [pkg, ...words] : words)]
}

/** The word most changed files share, when it covers at least half of them. */
export function inferScope(files: ChangedFile[]): string {
  const scored = files.filter(f => !['ci', 'docs'].includes(fileKind(f.path)) || files.every(g => fileKind(g.path) === fileKind(f.path)))
  const pool = scored.length ? scored : files
  if (!pool.length || pool.length > 12) return ''
  const counts = new Map<string, { files: number, rank: number }>()
  pool.forEach((f, index) => {
    scopeTokens(f.path).forEach((token, depth) => {
      const entry = counts.get(token) ?? { files: 0, rank: 0 }
      // Ties go to deeper tokens (`redact` over `components`), then to earlier files.
      counts.set(token, { files: entry.files + 1, rank: entry.rank + depth - index / 100 })
    })
  })
  const best = [...counts].sort((a, b) => b[1].files - a[1].files || b[1].rank - a[1].rank)[0]
  if (!best || best[1].files < Math.max(Math.min(pool.length, 2), Math.ceil(pool.length / 2))) return ''
  return best[0].slice(0, 20)
}

// ---------------------------------------------------------------- analysis

export function analyze(files: ChangedFile[], note = ''): Analysis {
  const noise: Analysis['noise'] = []
  const relevant: ChangedFile[] = []
  for (const f of files) {
    const reason = noiseReason(f)
    if (reason) noise.push({ path: f.path, reason })
    else relevant.push(f)
  }
  const added = new Set<string>()
  const removed = new Set<string>()
  const exportedRemoved = new Set<string>()
  const exportedAdded = new Set<string>()
  const touched = new Set<string>()
  for (const f of relevant) {
    if (fileKind(f.path) === 'docs') continue
    const scan = f.status === 'provided' ? f.added.slice(0, 400) : f.added
    for (const line of scan) {
      const name = declarationName(line)
      if (name) {
        added.add(name)
        if (isExported(line)) exportedAdded.add(name)
      }
    }
    for (const line of f.removed) {
      const name = declarationName(line)
      if (name) {
        removed.add(name)
        if (isExported(line)) exportedRemoved.add(name)
      }
    }
    f.contexts.forEach(c => touched.add(c))
  }
  const symbols = {
    added: [...added].filter(n => !removed.has(n)),
    removed: [...removed].filter(n => !added.has(n)),
    touched: [...new Set([...touched, ...[...added].filter(n => removed.has(n))])].filter(n => !added.has(n) || removed.has(n))
  }
  // A removed export that is still imported or used elsewhere was moved, not removed.
  const mentioned = new Set(relevant.flatMap(f => f.added.flatMap(line => line.match(/[A-Za-z_$][\w$]*/g) ?? [])))
  const breaking = [...exportedRemoved].filter(n => !exportedAdded.has(n) && !added.has(n) && !mentioned.has(n))
  const count = (list: ChangedFile[], key: 'added' | 'removed') => list.reduce((n, f) => n + (f.status === 'provided' ? 0 : f[key].length), 0)
  const relevantLines = relevant.reduce((n, f) => n + (f.status === 'provided' ? Math.min(f.added.length, 200) : f.added.length + f.removed.length), 0)
  const base = {
    files,
    relevant,
    noise,
    additions: count(files, 'added'),
    deletions: count(files, 'removed'),
    relevantLines,
    breaking,
    symbols,
    comments: addedComments(relevant),
    issues: [...new Set([...note.matchAll(/(?:^|[\s(])(#\d+|[A-Z][A-Z0-9]+-\d+)\b/g)].map(m => m[1]!))],
    tooBig: relevantLines > MODEL_LINE_LIMIT || relevant.length > MODEL_FILE_LIMIT
  }
  const { type, confident, reason } = inferType(base, typeFromText(note))
  const scope = /^\s*\w+\(([^)]+)\)!?:/.exec(note)?.[1]?.trim() ?? (type === 'build' && !relevant.length ? 'deps' : inferScope(relevant))
  return { ...base, type, confident, typeReason: reason, scope }
}

// ---------------------------------------------------------------- excerpt

const STATUS_WORDS: Record<FileStatus, string> = { added: 'new file', deleted: 'deleted', modified: 'modified', renamed: 'renamed', provided: 'full file' }

function fileLine(f: ChangedFile): string {
  const counts = f.status === 'provided' ? `${f.added.length} lines` : `+${f.added.length} -${f.removed.length}`
  const from = f.oldPath ? ` (from ${f.oldPath})` : ''
  return `- ${f.path}${from}: ${STATUS_WORDS[f.status]}, ${counts}`
}

function priority(line: string): number {
  if (!line.trim()) return -1
  if (declarationName(line)) return 3
  if (COMMENT_RE.test(line)) return 2
  if (/^\s*(import|from\s+\S+\s+import|use|require|#include|using)\b/.test(line)) return 0
  return 1
}

/**
 * The most telling changed lines of every file within a character budget.
 * Lines are picked round-robin across files (declarations and comments
 * first), so a big file cannot crowd out the others, and shown in their
 * original order.
 */
export function diffExcerpt(files: ChangedFile[], budget = EXCERPT_BUDGET): string {
  const candidates = files.map((f) => {
    const lines = f.status === 'provided'
      ? f.added.slice(0, 300).map((text, i) => ({ text: ` ${text}`, i, p: priority(text) }))
      : [...f.removed.map((text, i) => ({ text: `-${text}`, i, p: priority(text) })), ...f.added.map((text, i) => ({ text: `+${text}`, i: i + 0.5, p: priority(text) }))]
    const seen = new Set<string>()
    const unique = lines
      .filter(l => l.p >= 0)
      .map(l => ({ ...l, text: l.text.length > 110 ? `${l.text.slice(0, 107).trimEnd()}…` : l.text.replace(/\s+$/, '') }))
      .filter(l => !seen.has(l.text) && seen.add(l.text))
    return { f, queue: unique.sort((a, b) => b.p - a.p || a.i - b.i), picked: [] as typeof unique }
  }).filter(c => c.queue.length)
  let used = candidates.reduce((n, c) => n + c.f.path.length + 6, 0)
  let progress = true
  while (progress) {
    progress = false
    for (const c of candidates) {
      const next = c.queue[0]
      if (!next || used + next.text.length + 1 > budget) continue
      c.queue.shift()
      c.picked.push(next)
      used += next.text.length + 1
      progress = true
    }
  }
  return candidates
    .filter(c => c.picked.length)
    .map((c) => {
      const lines = c.picked.sort((a, b) => a.i - b.i).map(l => l.text)
      const more = c.queue.length ? `\n  … ${c.queue.length} more lines` : ''
      return `### ${c.f.path}\n${lines.join('\n')}${more}`
    })
    .join('\n\n')
}

// ---------------------------------------------------------------- prompt

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

function system(): string {
  return [
    'You write the subject line of git commits in the Conventional Commits format.',
    `Reply with exactly one line: <type>: <description>. Types: ${COMMIT_TYPES.join(', ')}.`,
    'The description says what the change does for the project, in the imperative mood (add, fix, remove, show), starting with a lowercase verb.',
    'At most 60 characters, no period at the end, no file names unless needed, no quotes.',
    // A 0.5B model writes poor German, so messages are always English; notes may be in any language.
    'Write the description in English, translate it if the input is in another language.'
  ].join(' ')
}

// One short example keeps a small model in the right format without much prompt.
const EXAMPLE: ChatMessage[] = [
  { role: 'user', content: 'Type hint: fix (small change that adds checks or conditions)\nFiles:\n- src/cart/total.js: modified, +3 -1\nIn: calculateTotal\nDiff excerpt:\n### src/cart/total.js\n-  return items.reduce((sum, i) => sum + i.price, 0)\n+  if (!items?.length) return 0\n+  return items.reduce((sum, i) => sum + i.price * i.quantity, 0)' },
  { role: 'assistant', content: 'fix: count item quantity in cart total and handle empty carts' }
]

function contextLines(a: Analysis, withHint: boolean): string[] {
  const lines: string[] = []
  if (withHint) lines.push(a.confident ? `Type: ${a.type} (${a.typeReason}). Use this type.` : `Type hint: ${a.type} (${a.typeReason})`)
  if (a.breaking.length) lines.push(`Breaking: removes ${a.breaking.slice(0, 4).join(', ')}`)
  const shown = a.relevant.slice(0, 12)
  lines.push(`Files (${a.relevant.length}, +${a.additions} -${a.deletions}):`, ...shown.map(fileLine))
  if (a.relevant.length > shown.length) lines.push(`- … ${a.relevant.length - shown.length} more files`)
  if (a.noise.length) lines.push(`Ignored: ${a.noise.slice(0, 4).map(n => `${n.path} (${n.reason})`).join(', ')}${a.noise.length > 4 ? ', …' : ''}`)
  if (a.symbols.added.length) lines.push(`New: ${a.symbols.added.slice(0, 8).join(', ')}`)
  if (a.symbols.removed.length) lines.push(`Removed: ${a.symbols.removed.slice(0, 8).join(', ')}`)
  if (a.symbols.touched.length) lines.push(`In: ${a.symbols.touched.slice(0, 8).join(', ')}`)
  if (a.comments.length) lines.push(`Added comments: ${a.comments.slice(0, 4).map(c => `"${c.slice(0, 100)}"`).join('; ')}`)
  return lines
}

/** Chat for a small diff: rules, file list and a compact excerpt. */
export function buildDiffPrompt(a: Analysis, note: string): ChatMessage[] {
  const lines = contextLines(a, true)
  if (note.trim()) lines.push(`Note from the author: ${note.trim().slice(0, 500)}`)
  const excerpt = diffExcerpt(a.relevant)
  if (excerpt) lines.push('Diff excerpt:', excerpt)
  return [{ role: 'system', content: system() }, ...EXAMPLE, { role: 'user', content: lines.join('\n') }]
}

const draftRequest = (draft: string) => `Rewrite this commit message draft as one Conventional Commit subject line. Keep its meaning, do not invent details:\n"${draft.trim().slice(0, 600)}"`

const DRAFT_EXAMPLE: ChatMessage[] = [
  { role: 'user', content: `${draftRequest('Absturz beim Speichern von leeren Notizen behoben')}\nType hint: fix` },
  { role: 'assistant', content: 'fix: prevent crash when saving empty notes' }
]
/** Chat that improves a message the user wrote in their own words; the file list is only context. */
export function buildDraftPrompt(a: Analysis | undefined, draft: string): ChatMessage[] {
  const lines = [draftRequest(draft)]
  if (a?.files.length) lines.push('Context:', ...contextLines(a, true).slice(0, 18))
  else if (a) lines.push(`Type hint: ${a.type}`)
  return [{ role: 'system', content: system() }, ...DRAFT_EXAMPLE, { role: 'user', content: lines.join('\n') }]
}

// ---------------------------------------------------------------- output

const IMPERATIVE: Record<string, string> = {
  added: 'add', adds: 'add', adding: 'add', fixed: 'fix', fixes: 'fix', fixing: 'fix', removed: 'remove', removes: 'remove', removing: 'remove',
  updated: 'update', updates: 'update', updating: 'update', changed: 'change', changes: 'change', changing: 'change', improved: 'improve',
  improves: 'improve', implemented: 'implement', implements: 'implement', refactored: 'refactor', refactors: 'refactor', renamed: 'rename',
  renames: 'rename', moved: 'move', moves: 'move', created: 'create', creates: 'create', deleted: 'delete', deletes: 'delete',
  introduced: 'introduce', introduces: 'introduce', replaced: 'replace', replaces: 'replace', bumped: 'bump', bumps: 'bump',
  upgraded: 'upgrade', upgrades: 'upgrade', allowed: 'allow', allows: 'allow', enabled: 'enable', enables: 'enable', disabled: 'disable',
  disables: 'disable', handled: 'handle', handles: 'handle', prevented: 'prevent', prevents: 'prevent', simplified: 'simplify',
  simplifies: 'simplify', extracted: 'extract', extracts: 'extract', corrected: 'correct', corrects: 'correct', supported: 'support',
  supports: 'support', made: 'make', makes: 'make', showed: 'show', shows: 'show', used: 'use', uses: 'use', reverted: 'revert',
  reverts: 'revert', cleaned: 'clean', cleans: 'clean', documented: 'document', documents: 'document', optimized: 'optimize',
  optimised: 'optimise', optimizes: 'optimize', converted: 'convert', converts: 'convert', ensured: 'ensure', ensures: 'ensure',
  avoided: 'avoid', avoids: 'avoid', reduced: 'reduce', reduces: 'reduce', increased: 'increase', increases: 'increase'
}

/** Description in the usual style: imperative first verb, lowercase start, no period, no filler. */
export function cleanDescription(text: string): string {
  let d = text.trim()
    .replace(/^["'`*_]+|["'`*_]+$/g, '')
    .replace(/^(this (commit|change|pr)|i|we)\s+/i, '')
    // Issue references go into the footer.
    .replace(/[,;(]?\s*\b(?:(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?|see)\s+)?(?:#\d+|[A-Z][A-Z0-9]+-\d+)\)?/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!;:,\s]+$/, '')
  const [first = '', ...rest] = d.split(' ')
  const verb = IMPERATIVE[first.toLowerCase()]
  if (verb) d = [verb, ...rest].join(' ')
  // Lowercase the first letter unless it starts an acronym or identifier such as API or README.
  if (/^[A-Z][a-z]/.test(d)) d = d[0]!.toLowerCase() + d.slice(1)
  return d
}

export interface Header {
  type: CommitType
  scope: string
  breaking: boolean
  description: string
}

export function formatHeader(h: Header): string {
  return `${h.type}${h.scope ? `(${h.scope})` : ''}${h.breaking ? '!' : ''}: ${h.description}`
}

/** Shortens at a word boundary so the header fits the usual 72 characters. */
export function fitDescription(h: Header): Header {
  const room = HEADER_MAX - formatHeader({ ...h, description: '' }).length
  if (h.description.length <= room) return h
  let cut = h.description.slice(0, room + 1)
  cut = cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(room * 0.6)))
  cut = cut.replace(/\s+(and|or|with|for|to|in|of|the|a|an|und|oder|mit|für|zu|im|in|der|die|das)$/i, '').replace(/[,;:\s-]+$/, '')
  return { ...h, description: cut }
}

/**
 * Turns raw model output into a valid header. The rules keep the type when
 * they were sure and always set the scope; the model's own type is used only
 * when the rules had to guess.
 */
export function headerFromModel(raw: string, a: Pick<Analysis, 'type' | 'confident' | 'scope' | 'breaking'>): Header | undefined {
  const line = raw.split('\n').map(l => l.trim().replace(/^```\w*|```$/g, '').replace(/^(commit message|subject|message)\s*:\s*/i, '').replace(/^[-*>]\s+/, '').trim()).find(Boolean)
  if (!line) return undefined
  // Small models sometimes drop the colon ("feat add dark mode"); a type word in front still counts.
  const m = /^(\w+)\s*(?:\(([^)]*)\))?\s*(!)?(?:\s*:\s*|\s+)(.+)$/.exec(line.replace(/^["'`]+|["'`]+$/g, ''))
  const modelType = m && (COMMIT_TYPES as readonly string[]).includes(m[1]!.toLowerCase()) ? m[1]!.toLowerCase() as CommitType : undefined
  const type = a.confident || !modelType ? a.type : modelType
  const description = cleanDescription(modelType ? m![4]! : line)
  if (description.length < 3) return undefined
  return fitDescription({ type, scope: a.scope, breaking: a.breaking.length > 0 || (!!modelType && !!m![3]), description: withVerb(description, type) })
}

/** Descriptions of a problem or a thing ("login error when …") get the verb of their type in front. */
function withVerb(description: string, type: CommitType): string {
  const first = description.split(' ')[0]!.toLowerCase()
  if (VERBS.has(first) || (type !== 'fix' && type !== 'feat')) return description
  return `${type === 'fix' ? 'fix' : 'add'} ${description}`
}

const VERBS = new Set([...Object.values(IMPERATIVE), ...('add fix remove update refactor rename move bump drop set show hide skip merge split sort limit raise lower keep let return log '
  + 'retry validate check use make allow enable disable handle prevent simplify extract correct replace revert clean document optimize optimise '
  + 'convert ensure avoid reduce increase create delete introduce upgrade downgrade initialize initialise trigger reuse format speed cache load '
  + 'store save open close render parse test configure expose export import pin unpin restore reset switch toggle wrap inline memoize debounce '
  + 'throttle migrate deprecate normalize normalise escape sanitize translate adjust align tweak polish shorten serve send fetch read write print '
  + 'display accept reject respect ignore include exclude extend apply start stop run build bundle emit mark tag flag guard clamp cap count '
  + 'compute calculate detect find match link redirect route map mock stub cover verify assert implement support improve change prefer resolve '
  + 'release prepare publish install uninstall group list add sync stream refresh rework rewrite restructure tidy unify finish complete').split(' ')])

const FALLBACK_VERB: Record<CommitType, string> = {
  feat: 'add', fix: 'fix', docs: 'update', style: 'format', refactor: 'refactor', perf: 'speed up', test: 'update tests for',
  build: 'update', ci: 'update', chore: 'update', revert: 'revert changes to'
}

function stemOf(path: string): string {
  return path.split('/').pop()!.replace(/\.[^.]+$/, '')
}

/** `QrTool` or `qr-tool` to `qr tool`. */
function words(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase()
}

/** Header from the rules alone: for browsers without WebGPU and as a first suggestion. */
export function ruleHeader(a: Analysis, note = ''): Header {
  const header = { type: a.type, scope: a.scope, breaking: a.breaking.length > 0 }
  const fromNote = cleanDescription(note.replace(/^\s*\w+(\([^)]*\))?!?:\s*/, '').split('\n')[0] ?? '')
  if (fromNote.length >= 3) return fitDescription({ ...header, description: fromNote })

  const files = a.relevant
  let description: string
  if (!files.length) {
    description = a.noise.some(n => n.reason === 'lockfile') ? 'update dependencies' : 'update project files'
  } else if (files.length === 1 && files[0]!.status === 'renamed' && files[0]!.oldPath) {
    description = `rename ${stemOf(files[0]!.oldPath)} to ${stemOf(files[0]!.path)}`
  } else if (files.every(f => f.status === 'deleted')) {
    description = `remove ${files.length === 1 ? stemOf(files[0]!.path) : `${files.length} files`}`
  } else if (a.type === 'test' && files.length === 1) {
    description = `${files[0]!.status === 'added' ? 'add tests for' : 'update tests for'} ${stemOf(files[0]!.path).replace(/[._-](test|spec)$/, '')}`
  } else if (a.type === 'docs') {
    description = `update ${files.length === 1 ? files[0]!.path.split('/').pop() : 'documentation'}`
  } else if (a.type === 'ci') {
    description = 'update CI workflow'
  } else if (a.type === 'build') {
    description = files.some(f => /package\.json|cargo\.toml|pyproject|requirements|go\.mod|gemfile|composer\.json/i.test(f.path)) ? 'update dependencies' : 'update build configuration'
  } else if (a.type === 'style') {
    description = `format ${a.scope || (files.length === 1 ? stemOf(files[0]!.path) : 'code')}`
  } else {
    const newFile = files.filter(f => f.status === 'added' && fileKind(f.path) === 'source').sort((x, y) => y.added.length - x.added.length)[0]
    const subject = a.type === 'feat' && newFile
      ? words(stemOf(newFile.path))
      : a.type === 'feat' && a.symbols.added.length
        ? a.symbols.added.slice(0, 2).join(' and ')
        : a.symbols.touched.length && a.symbols.touched.length <= 2
          ? a.symbols.touched.join(' and ')
          : a.scope || (files.length === 1 ? stemOf(files[0]!.path) : `${files.length} files`)
    description = `${FALLBACK_VERB[a.type]} ${subject}`
  }
  return fitDescription({ ...header, description })
}

/** Footer lines: breaking changes and the issues mentioned in the note. */
export function footer(a: Analysis, breaking: boolean): string {
  const lines: string[] = []
  if (breaking && a.breaking.length) lines.push(`BREAKING CHANGE: removes ${a.breaking.slice(0, 5).join(', ')}`)
  if (a.issues.length) lines.push(`Refs: ${a.issues.join(', ')}`)
  return lines.join('\n')
}

export interface Check {
  label: string
  ok: boolean
}

/** The rules of Conventional Commits and common style, for the checklist under the result. */
export function checkHeader(header: string): Check[] {
  const m = /^(\w+)(\(([\w./-]+)\))?(!)?: (.+)$/.exec(header)
  const description = m?.[5] ?? ''
  const first = description.split(' ')[0]?.toLowerCase() ?? ''
  return [
    { label: 'type(scope): description', ok: !!m && (COMMIT_TYPES as readonly string[]).includes(m[1]!) },
    { label: `At most ${HEADER_MAX} characters`, ok: header.length <= HEADER_MAX },
    { label: 'Starts lowercase', ok: !!description && !/^[A-ZÄÖÜ][a-zäöüß]/.test(description) },
    { label: 'No period at the end', ok: !!description && !/[.!]$/.test(description) },
    { label: 'Imperative mood', ok: !!description && !IMPERATIVE[first] }
  ]
}

/** Parses the input box: a diff when it looks like one, otherwise a note in the user's own words. */
export function readInput(text: string): { files: ChangedFile[], note: string } {
  if (!looksLikeDiff(text)) return { files: [], note: text }
  // Text before the first diff (a commit message from `git show`, a remark) is kept as a note.
  const firstDiff = text.search(/^(diff --git |--- \S)/m)
  const before = firstDiff > 0 ? text.slice(0, firstDiff) : ''
  const note = /^commit [0-9a-f]{7,}/m.test(before)
    ? before.split('\n').filter(l => /^ {4}\S/.test(l)).map(l => l.trim()).join(' ')
    : before.trim()
  return { files: parseDiff(text), note }
}
