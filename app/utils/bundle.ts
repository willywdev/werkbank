/**
 * Bundles several text files into one Markdown document that can be pasted
 * into a chat with an AI model: a file tree first, then every file in its own
 * fenced code block.
 */

export interface SourceFile {
  path: string
  content: string
}

/** Paths that are almost never useful in a prompt. */
export const DEFAULT_IGNORES = [
  'node_modules/', '.git/', 'dist/', 'build/', '.output/', '.nuxt/', '.next/', 'coverage/', '__pycache__/', '.venv/', 'venv/',
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', '.DS_Store'
]

const LANGUAGES: Record<string, string> = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'jsx', ts: 'typescript', mts: 'typescript', cts: 'typescript', tsx: 'tsx',
  vue: 'vue', svelte: 'svelte', html: 'html', htm: 'html', css: 'css', scss: 'scss', less: 'less',
  json: 'json', jsonc: 'jsonc', yaml: 'yaml', yml: 'yaml', toml: 'toml', xml: 'xml', svg: 'xml', ini: 'ini',
  md: 'markdown', mdx: 'mdx', py: 'python', rb: 'ruby', php: 'php', java: 'java', kt: 'kotlin', swift: 'swift',
  go: 'go', rs: 'rust', c: 'c', h: 'c', cpp: 'cpp', hpp: 'cpp', cs: 'csharp', sh: 'bash', bash: 'bash', zsh: 'bash',
  ps1: 'powershell', sql: 'sql', graphql: 'graphql', dockerfile: 'dockerfile', tf: 'hcl', lua: 'lua', r: 'r', dart: 'dart'
}

export function languageFor(path: string): string {
  const name = path.split('/').pop()!.toLowerCase()
  if (name === 'dockerfile') return 'dockerfile'
  if (name === 'makefile') return 'makefile'
  const extension = name.includes('.') ? name.split('.').pop()! : ''
  return LANGUAGES[extension] ?? ''
}

/** True when the path matches one of the patterns: `dir/` matches a folder anywhere, everything else a file name. */
export function isIgnored(path: string, patterns: string[]): boolean {
  const segments = path.split('/')
  return patterns.some((pattern) => {
    const p = pattern.trim()
    if (!p) return false
    if (p.endsWith('/')) return segments.slice(0, -1).includes(p.slice(0, -1))
    if (p.startsWith('*.')) return segments.at(-1)!.endsWith(p.slice(1))
    return segments.at(-1) === p || path === p
  })
}

/** Heuristic used by git: a NUL byte in the first 8 KB means binary. */
export function looksBinary(bytes: Uint8Array): boolean {
  return bytes.subarray(0, 8000).includes(0)
}

/** A fence longer than any backtick run in the content, so the block cannot end early. */
export function fenceFor(content: string): string {
  const longest = Math.max(0, ...[...content.matchAll(/`+/g)].map(m => m[0].length))
  return '`'.repeat(Math.max(3, longest + 1))
}

export function fileTree(paths: string[]): string {
  const lines: string[] = []
  const sorted = [...paths].sort()
  const printed = new Set<string>()
  for (const path of sorted) {
    const parts = path.split('/')
    parts.forEach((part, depth) => {
      const key = parts.slice(0, depth + 1).join('/')
      if (printed.has(key)) return
      printed.add(key)
      lines.push(`${'  '.repeat(depth)}${part}${depth < parts.length - 1 ? '/' : ''}`)
    })
  }
  return lines.join('\n')
}

export function bundleFiles(files: SourceFile[], options: { tree: boolean } = { tree: true }): string {
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path))
  const blocks: string[] = []
  if (options.tree && sorted.length) blocks.push(`# Files\n\n\`\`\`\n${fileTree(sorted.map(f => f.path))}\n\`\`\``)
  for (const file of sorted) {
    const content = file.content.replace(/\n$/, '')
    const fence = fenceFor(content)
    blocks.push(`## ${file.path}\n\n${fence}${languageFor(file.path)}\n${content}\n${fence}`)
  }
  return blocks.join('\n\n') + (blocks.length ? '\n' : '')
}
