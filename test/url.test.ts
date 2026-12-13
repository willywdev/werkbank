import { describe, expect, it } from 'vitest'
import { parseUrl, urlDecode, urlEncode } from '../app/utils/url'

describe('urlEncode', () => {
  it('encodes a component including reserved characters', () => {
    expect(urlEncode('a b&c=d/é')).toBe('a%20b%26c%3Dd%2F%C3%A9')
  })

  it('keeps URL structure in uri mode', () => {
    expect(urlEncode('https://example.com/a b?x=1&y=ä', 'uri')).toBe('https://example.com/a%20b?x=1&y=%C3%A4')
  })

  it('uses + for spaces in form mode', () => {
    expect(urlEncode('a b+c', 'form')).toBe('a+b%2Bc')
  })

  it('reports lone surrogates', () => {
    expect(() => urlEncode('\uD800')).toThrow(/surrogate/)
  })
})

describe('urlDecode', () => {
  it('round-trips all modes', () => {
    const text = 'Grüße & co / 100% sicher?'
    for (const mode of ['component', 'uri', 'form'] as const) {
      expect(urlDecode(urlEncode(text, mode), mode)).toBe(text)
    }
  })

  it('decodes + as space only in form mode', () => {
    expect(urlDecode('a+b', 'form')).toBe('a b')
    expect(urlDecode('a+b')).toBe('a+b')
  })

  it('reports the position of a malformed escape', () => {
    expect(() => urlDecode('abc%2')).toThrow('Malformed percent-encoding at position 4.')
    expect(() => urlDecode('ok%zz')).toThrow('position 3')
  })

  it('reports escapes that are not valid UTF-8', () => {
    expect(() => urlDecode('x%C3%28')).toThrow('position 2')
  })
})

describe('parseUrl', () => {
  it('splits a URL into its parts', () => {
    const url = parseUrl('  https://user:p%40ss@example.com:8443/path/to?q=1&q=2&empty=&name=J%C3%BCrgen#frag ')
    expect(url).toMatchObject({
      protocol: 'https:',
      username: 'user',
      password: 'p@ss',
      hostname: 'example.com',
      port: '8443',
      pathname: '/path/to',
      hash: '#frag',
      origin: 'https://example.com:8443'
    })
    expect(url.params).toEqual([
      { key: 'q', value: '1' },
      { key: 'q', value: '2' },
      { key: 'empty', value: '' },
      { key: 'name', value: 'Jürgen' }
    ])
  })

  it('decodes + in query values as space', () => {
    expect(parseUrl('https://x.test/?a=b+c').params).toEqual([{ key: 'a', value: 'b c' }])
  })

  it('omits default ports', () => {
    expect(parseUrl('https://example.com:443/').port).toBe('')
  })

  it('explains missing schemes and empty input', () => {
    expect(() => parseUrl('example.com/path')).toThrow(/scheme/)
    expect(() => parseUrl('   ')).toThrow(/enter a URL/)
    expect(() => parseUrl('http://exa mple.com')).toThrow(/not a valid URL/)
  })
})
