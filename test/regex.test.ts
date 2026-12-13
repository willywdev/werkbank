import { describe, expect, it, vi } from 'vitest'
import {
  captureGroupNames, compileRegex, findMatches, handleRegexRequest, RegexTimeoutError,
  runRegexWithTimeout, segmentText, validateFlags, type RegexResponse, type WorkerLike
} from '../app/utils/regex'

describe('validateFlags', () => {
  it('accepts valid flags', () => {
    expect(validateFlags('gimsuy')).toBeUndefined()
    expect(validateFlags('')).toBeUndefined()
  })

  it('rejects unknown, duplicate and conflicting flags', () => {
    expect(validateFlags('gx')).toMatch(/Unknown flag “x”/)
    expect(validateFlags('gg')).toMatch(/only appear once/)
    expect(validateFlags('uv')).toMatch(/cannot be combined/)
  })
})

describe('compileRegex', () => {
  it('reports invalid patterns readably', () => {
    expect(() => compileRegex('(a', '')).toThrow(/^Invalid pattern/)
    expect(() => compileRegex('a', 'q')).toThrow(/Unknown flag/)
  })
})

describe('captureGroupNames', () => {
  it('numbers groups and skips non-capturing ones, escapes and classes', () => {
    expect(captureGroupNames('(?<year>\\d{4})-(\\d{2})(?:x)(?=y)\\((?<day>[(]\\d))')).toEqual(['year', undefined, 'day'])
    expect(captureGroupNames('(?<!a)(?<=b)(c)')).toEqual([undefined])
  })
})

describe('findMatches', () => {
  it('finds all matches with the g flag, including groups and positions', () => {
    const { matches, truncated } = findMatches('(?<y>\\d{4})-(\\d{2})', 'g', 'from 2024-05 to 2025-12')
    expect(truncated).toBe(false)
    expect(matches).toEqual([
      { start: 5, end: 12, value: '2024-05', groups: [
        { index: 1, name: 'y', value: '2024', start: 5, end: 9 },
        { index: 2, name: undefined, value: '05', start: 10, end: 12 }
      ] },
      { start: 16, end: 23, value: '2025-12', groups: [
        { index: 1, name: 'y', value: '2025', start: 16, end: 20 },
        { index: 2, name: undefined, value: '12', start: 21, end: 23 }
      ] }
    ])
  })

  it('returns only the first match without g', () => {
    expect(findMatches('a', '', 'aaa').matches).toHaveLength(1)
  })

  it('reports unmatched optional groups as undefined', () => {
    const [match] = findMatches('a(b)?', '', 'a').matches
    expect(match!.groups).toEqual([{ index: 1, name: undefined, value: undefined, start: undefined, end: undefined }])
  })

  it('handles zero-width matches without looping forever', () => {
    expect(findMatches('', 'g', 'abc').matches).toHaveLength(4)
  })

  it('respects flags such as i and u', () => {
    expect(findMatches('ä', 'gi', 'Ä ä').matches).toHaveLength(2)
    expect(findMatches('.', 'gu', '👋').matches[0]!.value).toBe('👋')
  })

  it('truncates at the limit', () => {
    const result = findMatches('a', 'g', 'aaaaa', 3)
    expect(result.matches).toHaveLength(3)
    expect(result.truncated).toBe(true)
  })

  it('returns nothing when there is no match', () => {
    expect(findMatches('z', 'g', 'abc').matches).toEqual([])
  })
})

describe('segmentText', () => {
  it('splits text into plain and matched segments', () => {
    const { matches } = findMatches('\\d+', 'g', 'a1b22c')
    expect(segmentText('a1b22c', matches)).toEqual([
      { text: 'a' }, { text: '1', match: 0 }, { text: 'b' }, { text: '22', match: 1 }, { text: 'c' }
    ])
  })

  it('skips empty matches and keeps markup characters as plain text', () => {
    const text = '<b>x</b>'
    expect(segmentText(text, findMatches('', 'g', text).matches)).toEqual([{ text }])
  })
})

describe('handleRegexRequest', () => {
  it('wraps results and errors', () => {
    expect(handleRegexRequest({ pattern: 'a', flags: 'g', text: 'aa' })).toMatchObject({ ok: true })
    expect(handleRegexRequest({ pattern: '(', flags: '', text: '' })).toMatchObject({ ok: false })
  })
})

function fakeWorker(respond: boolean): WorkerLike & { terminated: boolean } {
  const worker = {
    terminated: false,
    onmessage: null as ((event: { data: RegexResponse }) => void) | null,
    onerror: null as ((event: unknown) => void) | null,
    postMessage(request: Parameters<WorkerLike['postMessage']>[0]) {
      if (respond) {
        queueMicrotask(() => worker.onmessage?.({ data: handleRegexRequest(request) }))
      }
    },
    terminate() {
      worker.terminated = true
    }
  }
  return worker
}

describe('runRegexWithTimeout', () => {
  it('resolves with the worker result and terminates the worker', async () => {
    const worker = fakeWorker(true)
    const result = await runRegexWithTimeout({ pattern: 'a', flags: 'g', text: 'aa' }, () => worker)
    expect(result.matches).toHaveLength(2)
    expect(worker.terminated).toBe(true)
  })

  it('rejects with the worker error message', async () => {
    await expect(runRegexWithTimeout({ pattern: '(', flags: '', text: '' }, () => fakeWorker(true)))
      .rejects.toThrow(/Invalid pattern/)
  })

  it('terminates a worker that does not answer in time', async () => {
    vi.useFakeTimers()
    const worker = fakeWorker(false)
    const promise = runRegexWithTimeout({ pattern: '(a+)+$', flags: '', text: 'a'.repeat(40) + '!' }, () => worker, 500)
    vi.advanceTimersByTime(500)
    await expect(promise).rejects.toThrow(RegexTimeoutError)
    expect(worker.terminated).toBe(true)
    vi.useRealTimers()
  })

  it('rejects when the worker crashes', async () => {
    const worker = fakeWorker(false)
    const promise = runRegexWithTimeout({ pattern: 'a', flags: '', text: '' }, () => worker)
    worker.onerror?.(new Event('error'))
    await expect(promise).rejects.toThrow(/worker failed/)
    expect(worker.terminated).toBe(true)
  })
})
