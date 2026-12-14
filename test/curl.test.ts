import { describe, expect, it } from 'vitest'
import { CurlParseError, parseCurl, shellSplit, toFetch, toHttpie, toPython } from '../app/utils/curl'

describe('shellSplit', () => {
  it('handles quotes, escapes and line continuations', () => {
    expect(shellSplit(`curl 'a b' "c \\"d\\"" e\\ f \\\n -X $'x\\ny'`)).toEqual(['curl', 'a b', 'c "d"', 'e f', '-X', 'x\ny'])
  })

  it('rejects unclosed quotes', () => {
    expect(() => shellSplit('curl \'abc')).toThrow(CurlParseError)
  })
})

describe('parseCurl', () => {
  it('parses method, headers and a JSON body', () => {
    const r = parseCurl(`curl -X POST https://api.example.com/v1 -H 'Content-Type: application/json' -H "Authorization: Bearer t" -d '{"a":1}'`)
    expect(r.method).toBe('POST')
    expect(r.url).toBe('https://api.example.com/v1')
    expect(r.headers).toEqual([['Content-Type', 'application/json'], ['Authorization', 'Bearer t']])
    expect(r.body).toBe('{"a":1}')
  })

  it('defaults to POST with data and adds a form content type', () => {
    const r = parseCurl('curl example.com -d a=1 -d b=2')
    expect(r).toMatchObject({ method: 'POST', url: 'http://example.com', body: 'a=1&b=2' })
    expect(r.headers).toEqual([['Content-Type', 'application/x-www-form-urlencoded']])
  })

  it('moves data into the query string with -G', () => {
    expect(parseCurl('curl -G https://x.dev/s --data-urlencode "q=a b"')).toMatchObject({ method: 'GET', url: 'https://x.dev/s?q=a%20b' })
  })

  it('understands attached short options, --json, -u and -F', () => {
    const r = parseCurl('curl -XPUT --json \'{"x":true}\' -u me:pw -F file=@a.png https://x.dev')
    expect(r.method).toBe('PUT')
    expect(r.user).toBe('me:pw')
    expect(r.form).toEqual([['file', '@a.png']])
    expect(r.headers).toContainEqual(['Content-Type', 'application/json'])
  })

  it('requires curl and a URL', () => {
    expect(() => parseCurl('wget x')).toThrow(CurlParseError)
    expect(() => parseCurl('curl -s')).toThrow(CurlParseError)
  })
})

describe('code generators', () => {
  const request = parseCurl(`curl https://api.example.com -H 'Content-Type: application/json' -d '{"name":"x","ok":true}'`)

  it('writes fetch with a JSON body', () => {
    expect(toFetch(request)).toBe([
      'const response = await fetch("https://api.example.com", {',
      '  method: "POST",',
      '  headers: {',
      '    "Content-Type": "application/json"',
      '  },',
      '  body: JSON.stringify({',
      '    "name": "x",',
      '    "ok": true',
      '  })',
      '})',
      'const data = await response.text()'
    ].join('\n'))
  })

  it('writes Python requests with json=', () => {
    const code = toPython(request)
    expect(code).toContain('json_data = {\n    "name": "x",\n    "ok": True\n}')
    expect(code).toContain('response = requests.post("https://api.example.com", json=json_data)')
  })

  it('writes HTTPie', () => {
    expect(toHttpie(parseCurl('curl -H "X-A: 1 2" https://x.dev'))).toBe('http GET https://x.dev \'X-A:1 2\'')
  })

  it('adds basic auth to fetch', () => {
    expect(toFetch(parseCurl('curl -u user:pass https://x.dev'))).toContain('"Authorization": "Basic dXNlcjpwYXNz"')
  })
})
