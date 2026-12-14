import { describe, expect, it } from 'vitest'
import { checkHeader, formatHeader, formatMessage, improveMessage, toBase, typeFromText, wrap } from '../app/utils/commit'

const header = (input: string) => formatHeader(improveMessage(input)!.header)
const message = (input: string) => {
  const r = improveMessage(input)!
  return formatMessage(r.header, r.body, r.footer)
}

describe('improveMessage', () => {
  it.each([
    ['fixed login error when the password is empty', 'fix: login error when the password is empty'],
    ['login error when password empty', 'fix: login error when password empty'],
    ['made search faster by caching the index', 'perf: make search faster by caching the index'],
    ['typo in readme', 'fix: typo in README'],
    ['tests for the parser', 'test: add tests for the parser'],
    ['bumped vue to 3.5', 'build(deps): bump Vue to 3.5'],
    ['The upload limit was raised to 50 MB', 'chore: raise upload limit to 50 MB'],
    ['Upload works again for files over 10MB', 'fix: upload for files over 10MB'],
    ['feat(api): add pagination to the users endpoint', 'feat(api): add pagination to the users endpoint'],
    ['feature: dark mode', 'feat: add dark mode'],
    ['[ui] updated the button colors', 'chore(ui): update the button colors'],
    ['I just refactored the date utils', 'refactor: refactor the date utils'],
    ['updated dependecies', 'build(deps): update dependencies'],
    ['fix crash in the settings page when no user is logged in', 'fix(settings): crash in the settings page when no user is logged in'],
    ['implemented retry logic for failed requests', 'feat: implement retry logic for failed requests'],
    ['prevents double submit of the contact form', 'fix(contact): prevent double submit of the contact form'],
    ['cleanup', 'refactor: clean up'],
    ['ci: run tests on node 22', 'ci: run tests on node 22']
  ])('%s', (input, expected) => {
    expect(header(input)).toBe(expected)
  })

  it('splits several changes into summary and body', () => {
    const r = improveMessage('Added dark mode toggle and fixed the date format in settings')!
    expect(formatMessage(r.header, r.body, r.footer)).toBe('feat: add dark mode toggle\n\n- Fix the date format in settings')
    expect(r.hints.join()).toContain('Several changes')
    expect(message('- added csv export\n- fixed date format in reports')).toBe('feat: add CSV export\n\n- Fix date format in reports')
  })

  it('does not split a sentence where "and" joins things', () => {
    expect(header('add import and export of settings')).toBe('feat: add import and export of settings')
  })

  it('moves issues to the footer and marks breaking changes', () => {
    expect(message('auth: fixed token refresh, closes #42')).toBe('fix(auth): token refresh\n\nCloses #42')
    expect(message('update the client, see JIRA-12')).toBe('chore: update the client\n\nRefs: JIRA-12')
    expect(message('BREAKING CHANGE: removed the v1 api')).toBe('refactor!: remove the v1 API\n\nBREAKING CHANGE: Remove the v1 API')
  })

  it('keeps the header within 72 characters and the rest in the body', () => {
    const r = improveMessage('Fixed a bug where the app crashed when uploading files larger than 10 MB because the buffer was not released')!
    expect(formatHeader(r.header).length).toBeLessThanOrEqual(72)
    expect(r.body.join(' ')).toContain('Because the buffer was not released.')
    const long = improveMessage(`add ${'very '.repeat(30)}long description`)!
    expect(formatHeader(long.header).length).toBeLessThanOrEqual(72)
    expect(long.body[0]).toContain('long description')
  })

  it('keeps and wraps the body the user wrote', () => {
    const r = improveMessage(`add caching for api responses\n\nThe api was called on every page load ${'and more '.repeat(10)}`)!
    expect(r.body[0]!.split('\n').every(l => l.length <= 72)).toBe(true)
    expect(r.body[0]).toMatch(/^The API was called/)
  })

  it('warns about German, vague and empty input', () => {
    expect(improveMessage('Login Fehler behoben wenn Passwort leer')!.hints.join()).toContain('German')
    expect(improveMessage('fixed some stuff')!.hints.join()).toContain('Vague')
    expect(improveMessage('  \n ')).toBeUndefined()
  })

  it('leaves a good message alone', () => {
    const r = improveMessage('feat(api): add pagination to the users endpoint')!
    expect(r.changes).toEqual([])
    expect(r.explicitType).toBe(true)
  })
})

describe('helpers', () => {
  it('finds the base form of verbs', () => {
    expect(['fixed', 'adds', 'adding', 'simplified', 'stopped', 'built', 'made'].map(toBase)).toEqual(['fix', 'add', 'add', 'simplify', 'stop', 'build', 'make'])
    expect(toBase('table')).toBeUndefined()
  })

  it('reads the type from words', () => {
    expect(typeFromText('fix crash when adding a file')).toEqual({ type: 'fix', explicit: false })
    expect(typeFromText('docs: x')).toEqual({ type: 'docs', explicit: true })
  })

  it('wraps at 72 characters', () => {
    expect(wrap('word '.repeat(40)).split('\n').every(l => l.length <= 72)).toBe(true)
  })

  it('checks headers', () => {
    expect(checkHeader('fix: login error').every(c => c.ok)).toBe(true)
    const bad = checkHeader('Fixed: Login error.')
    expect(bad.filter(c => !c.ok).map(c => c.label)).toEqual(['type(scope): description', 'Starts lowercase', 'No period at the end'])
    expect(checkHeader('fix: fixed login').find(c => c.label === 'Imperative mood')!.ok).toBe(false)
  })
})
