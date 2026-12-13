export const SUPPORTED_FLAGS = 'dgimsuvy'
export const MAX_MATCHES = 1000

/** Checks a flag string and returns a readable error, or undefined if valid. */
export function validateFlags(flags: string): string | undefined {
  for (const flag of flags) {
    if (!SUPPORTED_FLAGS.includes(flag)) return `Unknown flag “${flag}”. Allowed: ${SUPPORTED_FLAGS}.`
  }
  if (new Set(flags).size !== flags.length) return 'Each flag may only appear once.'
  if (flags.includes('u') && flags.includes('v')) return 'The flags u and v cannot be combined.'
  return undefined
}

export function compileRegex(pattern: string, flags: string): RegExp {
  const flagError = validateFlags(flags)
  if (flagError) throw new Error(flagError)
  try {
    return new RegExp(pattern, flags)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    throw new Error(message.replace(/^Invalid regular expression: /, 'Invalid pattern: '), { cause: e })
  }
}

/**
 * Lists the capture groups of a pattern in order; named groups carry their
 * name. Escapes, character classes and non-capturing groups are skipped.
 */
export function captureGroupNames(pattern: string): (string | undefined)[] {
  const names: (string | undefined)[] = []
  let inClass = false
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]
    if (char === '\\') {
      i++
      continue
    }
    if (inClass) {
      if (char === ']') inClass = false
      continue
    }
    if (char === '[') {
      inClass = true
      continue
    }
    if (char !== '(') continue
    if (pattern[i + 1] !== '?') {
      names.push(undefined)
      continue
    }
    const named = /^\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i + 1))
    if (named) names.push(named[1])
  }
  return names
}

export interface GroupMatch {
  /** 1-based group number */
  index: number
  name?: string
  value?: string
  start?: number
  end?: number
}

export interface RegexMatch {
  start: number
  end: number
  value: string
  groups: GroupMatch[]
}

export interface MatchResult {
  matches: RegexMatch[]
  truncated: boolean
}

/**
 * Finds matches. Without the g flag only the first match is returned, like
 * RegExp.prototype.exec. Positions are UTF-16 code unit offsets.
 */
export function findMatches(pattern: string, flags: string, text: string, limit = MAX_MATCHES): MatchResult {
  const regex = compileRegex(pattern, flags.includes('d') ? flags : `${flags}d`)
  const global = flags.includes('g') || flags.includes('y')
  const names = captureGroupNames(pattern)
  const matches: RegexMatch[] = []
  let truncated = false
  const iterator = global
    ? text.matchAll(regex.global ? regex : new RegExp(regex.source, `${regex.flags}g`))
    : [regex.exec(text)].filter(m => m !== null)
  for (const match of iterator) {
    if (matches.length >= limit) {
      truncated = true
      break
    }
    const groups: GroupMatch[] = []
    for (let i = 1; i < match.length; i++) {
      const range = match.indices?.[i]
      groups.push({ index: i, name: names[i - 1], value: match[i], start: range?.[0], end: range?.[1] })
    }
    matches.push({ start: match.index!, end: match.index! + match[0].length, value: match[0], groups })
  }
  return { matches, truncated }
}

export interface TextSegment {
  text: string
  /** Index into the matches array, or undefined for unmatched text. */
  match?: number
}

/** Splits text into plain and matched segments for safe rendering via spans. */
export function segmentText(text: string, matches: readonly RegexMatch[]): TextSegment[] {
  const segments: TextSegment[] = []
  let cursor = 0
  matches.forEach((match, i) => {
    if (match.end === match.start || match.start < cursor) return
    if (match.start > cursor) segments.push({ text: text.slice(cursor, match.start) })
    segments.push({ text: text.slice(match.start, match.end), match: i })
    cursor = match.end
  })
  if (cursor < text.length) segments.push({ text: text.slice(cursor) })
  return segments
}

export interface RegexRequest {
  pattern: string
  flags: string
  text: string
}

export type RegexResponse = { ok: true, result: MatchResult } | { ok: false, error: string }

/** Handles one request inside the worker. */
export function handleRegexRequest(request: RegexRequest): RegexResponse {
  try {
    return { ok: true, result: findMatches(request.pattern, request.flags, request.text) }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}

/** Minimal worker interface, so the timeout logic can be tested without a browser. */
export interface WorkerLike {
  postMessage(message: RegexRequest): void
  terminate(): void
  onmessage: ((event: { data: RegexResponse }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export class RegexTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Matching took longer than ${timeoutMs} ms and was stopped. The pattern probably causes catastrophic backtracking (ReDoS).`)
    this.name = 'RegexTimeoutError'
  }
}

/**
 * Runs a request in a fresh worker and terminates it after the timeout.
 * Terminating is the only reliable way to stop a runaway regular expression.
 */
export function runRegexWithTimeout(
  request: RegexRequest,
  createWorker: () => WorkerLike,
  timeoutMs = 1000
): Promise<MatchResult> {
  return new Promise((resolve, reject) => {
    const worker = createWorker()
    const timer = setTimeout(() => {
      worker.terminate()
      reject(new RegexTimeoutError(timeoutMs))
    }, timeoutMs)
    worker.onmessage = ({ data }) => {
      clearTimeout(timer)
      worker.terminate()
      if (data.ok) resolve(data.result)
      else reject(new Error(data.error))
    }
    worker.onerror = () => {
      clearTimeout(timer)
      worker.terminate()
      reject(new Error('The regular expression worker failed.'))
    }
    worker.postMessage(request)
  })
}
