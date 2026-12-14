import { describe, expect, it } from 'vitest'
import { bundleFiles, DEFAULT_IGNORES, fenceFor, fileTree, isIgnored, languageFor, looksBinary } from '../app/utils/bundle'

describe('bundleFiles', () => {
  it('writes a file tree and one code block per file', () => {
    const md = bundleFiles([{ path: 'src/b.ts', content: 'const b = 1\n' }, { path: 'README.md', content: '# Hi' }])
    expect(md).toBe('# Files\n\n```\nREADME.md\nsrc/\n  b.ts\n```\n\n## README.md\n\n```markdown\n# Hi\n```\n\n## src/b.ts\n\n```typescript\nconst b = 1\n```\n')
  })

  it('uses a longer fence when the content contains backticks', () => {
    expect(fenceFor('a ``` b')).toBe('````')
    expect(fenceFor('plain')).toBe('```')
  })
})

describe('helpers', () => {
  it('detects languages', () => {
    expect(languageFor('a/Dockerfile')).toBe('dockerfile')
    expect(languageFor('x.py')).toBe('python')
    expect(languageFor('LICENSE')).toBe('')
  })

  it('ignores folders anywhere and file names', () => {
    expect(isIgnored('app/node_modules/x/index.js', DEFAULT_IGNORES)).toBe(true)
    expect(isIgnored('pnpm-lock.yaml', DEFAULT_IGNORES)).toBe(true)
    expect(isIgnored('src/build.ts', DEFAULT_IGNORES)).toBe(false)
    expect(isIgnored('a/b.log', ['*.log'])).toBe(true)
  })

  it('detects binary content by NUL bytes', () => {
    expect(looksBinary(new Uint8Array([72, 0, 105]))).toBe(true)
    expect(looksBinary(new TextEncoder().encode('text'))).toBe(false)
  })

  it('builds a nested tree', () => {
    expect(fileTree(['a/b/c.ts', 'a/d.ts'])).toBe('a/\n  b/\n    c.ts\n  d.ts')
  })
})
