/**
 * Parses a cURL command line and turns it into code for fetch (JavaScript),
 * Python requests or HTTPie. Only the options that change the request are
 * understood; options like -L, -s or --compressed are ignored.
 */

export interface CurlRequest {
  method: string
  url: string
  headers: [string, string][]
  /** Raw request body (from -d, --data-raw, --json, …). */
  body?: string
  /** multipart/form-data fields from -F; values starting with @ are files. */
  form: [string, string][]
  /** user:password from -u. */
  user?: string
  insecure: boolean
  followRedirects: boolean
  /** Options that were recognised but cannot be represented. */
  warnings: string[]
}

export class CurlParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CurlParseError'
  }
}

/** Splits a POSIX shell command line into words (quotes, escapes, line continuations). */
export function shellSplit(input: string): string[] {
  const words: string[] = []
  let word = ''
  let inWord = false
  let i = 0
  const text = input.replace(/\\\r?\n/g, ' ').replace(/\^\r?\n/g, ' ')
  while (i < text.length) {
    const char = text[i]!
    if (/\s/.test(char)) {
      if (inWord) words.push(word)
      word = ''
      inWord = false
      i++
    } else if (char === '\'') {
      const end = text.indexOf('\'', i + 1)
      if (end === -1) throw new CurlParseError('Unclosed single quote.')
      word += text.slice(i + 1, end)
      inWord = true
      i = end + 1
    } else if (char === '$' && text[i + 1] === '\'') {
      // ANSI-C quoting: $'line1\nline2'
      let j = i + 2
      while (j < text.length && text[j] !== '\'') {
        if (text[j] === '\\' && j + 1 < text.length) {
          const escaped = text[j + 1]!
          word += ({ 'n': '\n', 't': '\t', 'r': '\r', '\\': '\\', '\'': '\'', '"': '"' } as Record<string, string>)[escaped] ?? `\\${escaped}`
          j += 2
        } else {
          word += text[j]
          j++
        }
      }
      if (j >= text.length) throw new CurlParseError('Unclosed $\' quote.')
      inWord = true
      i = j + 1
    } else if (char === '"') {
      let j = i + 1
      while (j < text.length && text[j] !== '"') {
        if (text[j] === '\\' && j + 1 < text.length && '"\\$`'.includes(text[j + 1]!)) {
          word += text[j + 1]
          j += 2
        } else {
          word += text[j]
          j++
        }
      }
      if (j >= text.length) throw new CurlParseError('Unclosed double quote.')
      inWord = true
      i = j + 1
    } else if (char === '\\' && i + 1 < text.length) {
      word += text[i + 1]
      inWord = true
      i += 2
    } else {
      word += char
      inWord = true
      i++
    }
  }
  if (inWord) words.push(word)
  return words
}

const VALUE_OPTIONS = new Set([
  '-X', '--request', '-H', '--header', '-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode', '--json',
  '-F', '--form', '--form-string', '-u', '--user', '-A', '--user-agent', '-e', '--referer', '-b', '--cookie', '--url',
  '-o', '--output', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '-w', '--write-out', '--retry', '-c', '--cookie-jar'
])

function encodeUrlencodeArg(value: string): string {
  // --data-urlencode name=value encodes only the value; a leading = encodes everything.
  const eq = value.indexOf('=')
  if (eq === -1) return encodeURIComponent(value)
  if (eq === 0) return encodeURIComponent(value.slice(1))
  return `${value.slice(0, eq)}=${encodeURIComponent(value.slice(eq + 1))}`
}

export function parseCurl(command: string): CurlRequest {
  const words = shellSplit(command.trim())
  if (words[0] !== 'curl') throw new CurlParseError('The command has to start with curl.')
  const request: CurlRequest = { method: '', url: '', headers: [], form: [], insecure: false, followRedirects: false, warnings: [] }
  const data: string[] = []
  let get = false
  let head = false
  let json = false

  for (let i = 1; i < words.length; i++) {
    let option = words[i]!
    let value: string | undefined
    if (option.startsWith('--') && option.includes('=')) {
      value = option.slice(option.indexOf('=') + 1)
      option = option.slice(0, option.indexOf('='))
    } else if (/^-[A-Za-z]./.test(option) && VALUE_OPTIONS.has(option.slice(0, 2))) {
      // Short option with its value attached: -XPOST, -HAccept:x
      value = option.slice(2)
      option = option.slice(0, 2)
    }
    const takeValue = () => {
      if (value !== undefined) return value
      const next = words[++i]
      if (next === undefined) throw new CurlParseError(`${option} needs a value.`)
      return next
    }
    if (!option.startsWith('-') || option === '-') {
      if (!request.url) request.url = option
      else request.warnings.push(`Additional URL ignored: ${option}`)
      continue
    }
    switch (option) {
      case '-X': case '--request':
        request.method = takeValue().toUpperCase()
        break
      case '-H': case '--header': {
        const header = takeValue()
        const colon = header.indexOf(':')
        if (colon > 0) request.headers.push([header.slice(0, colon).trim(), header.slice(colon + 1).trim()])
        break
      }
      case '-d': case '--data': case '--data-ascii': case '--data-binary': {
        const v = takeValue()
        if (v.startsWith('@')) request.warnings.push(`Body is read from the file ${v.slice(1)}; the file is not included.`)
        data.push(option === '--data-binary' ? v : v.replace(/[\r\n]/g, ''))
        break
      }
      case '--data-raw':
        data.push(takeValue())
        break
      case '--data-urlencode':
        data.push(encodeUrlencodeArg(takeValue()))
        break
      case '--json':
        data.push(takeValue())
        json = true
        break
      case '-F': case '--form': case '--form-string': {
        const field = takeValue()
        const eq = field.indexOf('=')
        if (eq > 0) request.form.push([field.slice(0, eq), field.slice(eq + 1)])
        break
      }
      case '-u': case '--user':
        request.user = takeValue()
        break
      case '-A': case '--user-agent':
        request.headers.push(['User-Agent', takeValue()])
        break
      case '-e': case '--referer':
        request.headers.push(['Referer', takeValue()])
        break
      case '-b': case '--cookie':
        request.headers.push(['Cookie', takeValue()])
        break
      case '--url':
        request.url = takeValue()
        break
      case '-G': case '--get':
        get = true
        break
      case '-I': case '--head':
        head = true
        break
      case '-k': case '--insecure':
        request.insecure = true
        break
      case '-L': case '--location':
        request.followRedirects = true
        break
      default:
        if (VALUE_OPTIONS.has(option)) takeValue()
        // Flags such as -s, -v, -i or --compressed do not change the request.
    }
  }

  if (!request.url) throw new CurlParseError('No URL found.')
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(request.url)) request.url = `http://${request.url}`

  if (data.length && get) {
    request.url += (request.url.includes('?') ? '&' : '?') + data.join('&')
  } else if (data.length) {
    request.body = data.join('&')
  }
  const hasHeader = (name: string) => request.headers.some(([key]) => key.toLowerCase() === name.toLowerCase())
  if (json) {
    if (!hasHeader('Content-Type')) request.headers.push(['Content-Type', 'application/json'])
    if (!hasHeader('Accept')) request.headers.push(['Accept', 'application/json'])
  } else if (request.body !== undefined && !hasHeader('Content-Type')) {
    request.headers.push(['Content-Type', 'application/x-www-form-urlencoded'])
  }
  if (!request.method) {
    request.method = head ? 'HEAD' : (request.body !== undefined || request.form.length) ? 'POST' : 'GET'
  }
  return request
}

function base64Utf8(value: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(value)))
}

function isJsonBody(request: CurlRequest): boolean {
  if (request.body === undefined) return false
  const type = request.headers.find(([key]) => key.toLowerCase() === 'content-type')?.[1] ?? ''
  if (!/json/i.test(type)) return false
  try {
    JSON.parse(request.body)
    return true
  } catch {
    return false
  }
}

const js = (value: string) => JSON.stringify(value)

export function toFetch(request: CurlRequest): string {
  const headers = [...request.headers]
  if (request.user) headers.push(['Authorization', `Basic ${base64Utf8(request.user)}`])
  const lines: string[] = []
  if (request.form.length) {
    lines.push('const form = new FormData()')
    for (const [name, value] of request.form) {
      lines.push(value.startsWith('@')
        ? `form.append(${js(name)}, fileInput.files[0]) // ${value.slice(1)}`
        : `form.append(${js(name)}, ${js(value)})`)
    }
    lines.push('')
  }
  const options: string[] = []
  if (request.method !== 'GET') options.push(`  method: ${js(request.method)}`)
  // fetch sets the multipart boundary itself, so the Content-Type header has to go.
  const usable = request.form.length ? headers.filter(([key]) => key.toLowerCase() !== 'content-type') : headers
  if (usable.length) {
    options.push(`  headers: {\n${usable.map(([k, v]) => `    ${js(k)}: ${js(v)}`).join(',\n')}\n  }`)
  }
  if (request.form.length) options.push('  body: form')
  else if (isJsonBody(request)) options.push(`  body: JSON.stringify(${JSON.stringify(JSON.parse(request.body!), null, 2).replace(/\n/g, '\n  ')})`)
  else if (request.body !== undefined) options.push(`  body: ${js(request.body)}`)
  lines.push(options.length
    ? `const response = await fetch(${js(request.url)}, {\n${options.join(',\n')}\n})`
    : `const response = await fetch(${js(request.url)})`)
  lines.push('const data = await response.text()')
  return lines.join('\n')
}

function py(value: string): string {
  return JSON.stringify(value)
}

function pyValue(value: unknown, indent = ''): string {
  if (value === null) return 'None'
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (typeof value === 'string') return py(value)
  if (typeof value === 'number') return String(value)
  const inner = `${indent}    `
  if (Array.isArray(value)) {
    if (!value.length) return '[]'
    return `[\n${value.map(v => inner + pyValue(v, inner)).join(',\n')}\n${indent}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
  if (!entries.length) return '{}'
  return `{\n${entries.map(([k, v]) => `${inner}${py(k)}: ${pyValue(v, inner)}`).join(',\n')}\n${indent}}`
}

export function toPython(request: CurlRequest): string {
  const lines = ['import requests', '']
  const args = [py(request.url)]
  const headers = request.form.length ? request.headers.filter(([key]) => key.toLowerCase() !== 'content-type') : request.headers
  const jsonBody = isJsonBody(request)
  const usable = jsonBody ? headers.filter(([key]) => key.toLowerCase() !== 'content-type') : headers
  if (usable.length) {
    lines.push(`headers = {\n${usable.map(([k, v]) => `    ${py(k)}: ${py(v)}`).join(',\n')}\n}`, '')
    args.push('headers=headers')
  }
  if (request.form.length) {
    const files = request.form.filter(([, v]) => v.startsWith('@'))
    const fields = request.form.filter(([, v]) => !v.startsWith('@'))
    if (fields.length) {
      lines.push(`data = {\n${fields.map(([k, v]) => `    ${py(k)}: ${py(v)}`).join(',\n')}\n}`, '')
      args.push('data=data')
    }
    if (files.length) {
      lines.push(`files = {\n${files.map(([k, v]) => `    ${py(k)}: open(${py(v.slice(1))}, "rb")`).join(',\n')}\n}`, '')
      args.push('files=files')
    }
  } else if (jsonBody) {
    lines.push(`json_data = ${pyValue(JSON.parse(request.body!))}`, '')
    args.push('json=json_data')
  } else if (request.body !== undefined) {
    lines.push(`data = ${py(request.body)}`, '')
    args.push('data=data')
  }
  if (request.user) {
    const colon = request.user.indexOf(':')
    args.push(`auth=(${py(colon === -1 ? request.user : request.user.slice(0, colon))}, ${py(colon === -1 ? '' : request.user.slice(colon + 1))})`)
  }
  if (request.insecure) args.push('verify=False')
  const method = request.method.toLowerCase()
  const call = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method)
    ? `requests.${method}(${args.join(', ')})`
    : `requests.request(${py(request.method)}, ${args.join(', ')})`
  lines.push(`response = ${call}`, 'print(response.status_code)', 'print(response.text)')
  return lines.join('\n')
}

/** Quotes a word for a POSIX shell. */
export function shellQuote(value: string): string {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, '\'\\\'\'')}'`
}

export function toHttpie(request: CurlRequest): string {
  const parts = ['http']
  if (request.form.length) parts.push('--form')
  if (request.insecure) parts.push('--verify=no')
  if (request.followRedirects) parts.push('--follow')
  if (request.user) parts.push('--auth', shellQuote(request.user))
  parts.push(request.method, shellQuote(request.url))
  for (const [key, value] of request.headers) {
    if (request.form.length && key.toLowerCase() === 'content-type') continue
    parts.push(shellQuote(`${key}:${value}`))
  }
  for (const [name, value] of request.form) parts.push(shellQuote(value.startsWith('@') ? `${name}@${value.slice(1)}` : `${name}=${value}`))
  let command = parts.join(' ')
  if (!request.form.length && request.body !== undefined) command = `printf '%s' ${shellQuote(request.body)} | ${command}`
  return command
}
