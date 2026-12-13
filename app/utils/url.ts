export type UrlEncodeMode = 'component' | 'uri' | 'form'

/**
 * - component: encodeURIComponent, for single query values or path segments
 * - uri: encodeURI, keeps URL structure characters such as / ? & =
 * - form: application/x-www-form-urlencoded, spaces become +
 */
export function urlEncode(text: string, mode: UrlEncodeMode = 'component'): string {
  try {
    switch (mode) {
      case 'uri':
        return encodeURI(text)
      case 'form':
        return encodeURIComponent(text).replace(/%20/g, '+')
      default:
        return encodeURIComponent(text)
    }
  } catch {
    // Only lone UTF-16 surrogates cannot be encoded.
    throw new Error('The text contains an invalid Unicode character (lone surrogate).')
  }
}

function findMalformedEscape(text: string): number {
  const invalid = /%(?![0-9a-f]{2})/i.exec(text)
  if (invalid) return invalid.index
  // Valid hex escapes that do not form valid UTF-8: find the first failing one.
  for (const match of text.matchAll(/(?:%[0-9a-f]{2})+/gi)) {
    try {
      decodeURIComponent(match[0])
    } catch {
      return match.index
    }
  }
  return -1
}

export function urlDecode(text: string, mode: UrlEncodeMode = 'component'): string {
  const input = mode === 'form' ? text.replace(/\+/g, ' ') : text
  try {
    return mode === 'uri' ? decodeURI(input) : decodeURIComponent(input)
  } catch {
    const position = findMalformedEscape(input)
    throw new Error(position >= 0
      ? `Malformed percent-encoding at position ${position + 1}.`
      : 'Malformed percent-encoding.')
  }
}

export interface QueryParam {
  key: string
  value: string
}

export interface ParsedUrl {
  href: string
  protocol: string
  username: string
  password: string
  hostname: string
  port: string
  pathname: string
  search: string
  hash: string
  origin: string
  params: QueryParam[]
}

/** Splits a URL into its parts. Query parameters keep their order and duplicates. */
export function parseUrl(input: string): ParsedUrl {
  const value = input.trim()
  if (!value) {
    throw new Error('Please enter a URL.')
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(/^[a-z][a-z0-9+.-]*:/i.test(value)
      ? 'This is not a valid URL.'
      : 'This is not a valid absolute URL. Did you forget the scheme, e.g. https://?')
  }
  return {
    href: url.href,
    protocol: url.protocol,
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    hostname: url.hostname,
    port: url.port,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    origin: url.origin,
    params: [...url.searchParams].map(([key, value]) => ({ key, value }))
  }
}
