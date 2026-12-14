import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buildPolicy, extractInlineScripts, injectSecurityMeta, sha256Source, TILE_ORIGIN } from '../modules/csp/policy'

const page = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{}}</script>
<script type="module" src="/_nuxt/entry.js" crossorigin></script>
<script>window.__NUXT__={}</script>
<script type="application/json" id="__NUXT_DATA__">[1]</script>
</head><body></body></html>`

describe('extractInlineScripts', () => {
  it('returns only executable inline scripts', () => {
    expect(extractInlineScripts(page)).toEqual(['{"imports":{}}', 'window.__NUXT__={}'])
  })

  it('ignores external scripts with src', () => {
    expect(extractInlineScripts('<script src="a.js"></script>')).toEqual([])
  })

  it('returns an empty list without scripts', () => {
    expect(extractInlineScripts('<p>no script</p>')).toEqual([])
  })
})

describe('sha256Source', () => {
  it('creates a CSP hash source', () => {
    const expected = createHash('sha256').update('alert(1)').digest('base64')
    expect(sha256Source('alert(1)')).toBe(`'sha256-${expected}'`)
  })
})

describe('buildPolicy', () => {
  const policy = buildPolicy([sha256Source('a'), sha256Source('a')])

  it('contains neither unsafe-eval nor unsafe-inline for scripts', () => {
    expect(policy).not.toContain('unsafe-eval')
    const scriptSrc = policy.split('; ').find(d => d.startsWith('script-src'))
    expect(scriptSrc).toBeDefined()
    expect(scriptSrc).not.toContain('unsafe-inline')
  })

  it('allows images only from self, data:, blob: and the tile server', () => {
    expect(policy).toContain(`img-src 'self' data: blob: ${TILE_ORIGIN};`)
    expect(policy).toContain('media-src \'self\' blob:;')
  })

  it('deduplicates hashes', () => {
    expect(policy.match(/sha256-/g)).toHaveLength(1)
  })

  it('sets strict default-src and object-src', () => {
    expect(policy).toContain('default-src \'self\';')
    expect(policy).toContain('object-src \'none\';')
  })
})

describe('injectSecurityMeta', () => {
  it('inserts CSP and referrer policy right after <head>', () => {
    const result = injectSecurityMeta(page)
    expect(result).toMatch(/^<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy"/)
    expect(result).toContain('<meta name="referrer" content="no-referrer">')
    expect(result).toContain(sha256Source('window.__NUXT__={}'))
    expect(result).toContain(sha256Source('{"imports":{}}'))
    expect(result).not.toContain(sha256Source('[1]'))
  })

  it('throws without <head>', () => {
    expect(() => injectSecurityMeta('<p>x</p>')).toThrow(/head/)
  })

  it('throws on a duplicate CSP', () => {
    expect(() => injectSecurityMeta(injectSecurityMeta(page))).toThrow(/already/)
  })
})
