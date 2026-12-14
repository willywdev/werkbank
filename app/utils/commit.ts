/**
 * Turns a commit message in the user's own words into a Conventional Commit
 * message, with rules only: no model, no network. Several small passes work
 * together, and each one notes what it changed:
 *
 * 1. prefixes: an existing `type(scope)!:`, a `[scope]` or `area:` label,
 *    type aliases such as "bugfix" or "feature"
 * 2. footer data: issue references and breaking changes
 * 3. several changes in one sentence are split; the first is the summary,
 *    the rest go into the body
 * 4. per change: filler words out, passive voice and past or third-person
 *    verbs into the imperative, typos and the spelling of tech terms
 * 5. type and scope from keywords and the leading verb
 * 6. a problem description gets the verb of its type ("login error" → "fix login error")
 * 7. a too long header loses its reason clause, brackets or articles to the
 *    body before it is cut
 */

export const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'] as const
export type CommitType = typeof COMMIT_TYPES[number]

export const TYPE_LABELS: Record<CommitType, string> = {
  feat: 'New feature',
  fix: 'Bug fix',
  docs: 'Documentation',
  style: 'Formatting',
  refactor: 'Refactoring',
  perf: 'Performance',
  test: 'Tests',
  build: 'Build & dependencies',
  ci: 'CI',
  chore: 'Maintenance',
  revert: 'Revert'
}

export const HEADER_MAX = 72
export const INPUT_MAX = 2000

/** Words people put in front instead of a type. */
const TYPE_ALIASES: Record<string, CommitType> = {
  ...Object.fromEntries(COMMIT_TYPES.map(t => [t, t])),
  feature: 'feat', features: 'feat', bugfix: 'fix', bug: 'fix', hotfix: 'fix', doc: 'docs', documentation: 'docs',
  tests: 'test', testing: 'test', refactoring: 'refactor', performance: 'perf', deps: 'build', dependencies: 'build',
  formatting: 'style', lint: 'style', misc: 'chore', maintenance: 'chore'
}

const TEXT_HINTS: [CommitType, RegExp][] = [
  ['revert', /\b(revert(s|ed|ing)?|roll(ed)? back|undo)\b/],
  ['fix', /\b(fix(e[sd]|ing)?|bug(s|fix)?|hotfix|crash(es|ed|ing)?|error|errors|broken|breaks?|issue|wrong|incorrect|prevent(s|ed)?|resolve[sd]?|regression|typo|fail(s|ed|ing|ure)?|not working|doesn'?t work|no longer)\b/],
  ['perf', /\b(perf|performance|faster|slow|speed(s|ed)? up|optimi[sz](e[sd]?|ing|ation)|cach(e|ing)|lazy[- ]load\w*|memory usage)\b/],
  ['docs', /\b(docs?|readme|documentation|changelog|jsdoc|docstrings?|comments?)\b/],
  ['test', /\b(tests?|unit tests?|e2e|specs?|coverage|test cases?)\b/],
  ['refactor', /\b(refactor(s|ed|ing)?|remov(e|es|ed|ing)|delet(e|es|ed|ing)|restructur\w*|rename[sd]?|extract(s|ed)?|clean(ed)? ?up|simplif(y|ies|ied)|reorgani[sz]\w*|dead code)\b/],
  ['style', /\b(format(ting|ted)?|lint(ing)?|whitespace|prettier|indentation|code style)\b/],
  ['build', /\b(dependenc(y|ies)|deps|bump(s|ed)?|upgrade[sd]?|package\.json|webpack|vite|dockerfile|build script)\b/],
  ['ci', /\b(ci|pipeline|workflows?|github actions|gitlab ci)\b/],
  ['feat', /\b(add(s|ed|ing)?|new|support(s|ed)?|implement(s|ed)?|introduc(e|es|ed)|allow(s|ed)?|enable[sd]?|create[sd]?|feature)\b/],
  ['chore', /\b(chore|housekeeping|gitignore|editorconfig)\b/]
]

/** Type a text asks for: an explicit `type:` prefix wins, then the first keyword of the first words, then of the whole text. */
export function typeFromText(text: string): { type: CommitType, explicit: boolean } | undefined {
  const t = text.trim().toLowerCase()
  if (!t) return undefined
  const prefix = /^(\w+)(\([^)]*\))?!?:/.exec(t)
  if (prefix && TYPE_ALIASES[prefix[1]!]) return { type: TYPE_ALIASES[prefix[1]!]!, explicit: true }
  // The first words weigh most: "fix crash when adding a file" is a fix, not a feature.
  const firstWords = t.split(/\s+/).slice(0, 3).join(' ')
  for (const part of [firstWords, t]) {
    let best: { type: CommitType, at: number } | undefined
    for (const [type, re] of TEXT_HINTS) {
      const m = re.exec(part)
      if (m && (!best || m.index < best.at)) best = { type, at: m.index }
    }
    if (best) return { type: best.type, explicit: false }
  }
  return undefined
}

// ---------------------------------------------------------------- verbs

const VERBS = new Set(('add fix remove update refactor rename move bump drop set show hide skip merge split sort limit raise lower keep let return log '
  + 'retry validate check use make allow enable disable handle prevent simplify extract correct replace revert clean document optimize optimise '
  + 'convert ensure avoid reduce increase create delete introduce upgrade downgrade initialize initialise trigger reuse format speed cache load '
  + 'store save open close render parse test configure expose export import pin unpin restore reset switch toggle wrap inline memoize debounce '
  + 'throttle migrate deprecate normalize normalise escape sanitize translate adjust align tweak polish shorten serve send fetch read write print '
  + 'display accept reject respect ignore include exclude extend apply start stop run build bundle emit mark tag flag guard clamp cap count '
  + 'compute calculate detect find match link redirect route map mock stub cover verify assert implement support improve change prefer resolve '
  + 'release prepare publish install uninstall group list sync stream refresh rework rewrite restructure tidy unify finish complete rebuild '
  + 'replace reorder reorganize reorganise rearrange restrict permit block unblock catch throw wait retry lint style center centre resize scale '
  + 'collapse expand focus select filter search paginate deduplicate dedupe trim strip pad encode decode encrypt decrypt hash sign upload download '
  + 'enforce require upgrade remove rollback undo redo bump lock unlock bind attach detach mount unmount register unregister fall prefill '
  + 'clarify explain mention describe note warn notify recover reconnect lazy preload persist reload preserve forward wire hook connect '
  + 'disconnect get add speed').split(' '))

/** Irregular and common forms the suffix rules would get wrong. */
const IRREGULAR: Record<string, string> = {
  made: 'make', makes: 'make', making: 'make', built: 'build', rebuilt: 'rebuild', wrote: 'write', written: 'write', rewrote: 'rewrite',
  rewritten: 'rewrite', ran: 'run', hid: 'hide', hidden: 'hide', shown: 'show', kept: 'keep', sped: 'speed', found: 'find', got: 'get',
  gotten: 'get', set: 'set', sets: 'set', split: 'split', let: 'let', threw: 'throw', thrown: 'throw', caught: 'catch', sent: 'send',
  read: 'read', led: 'lead', cleanup: 'clean up', setup: 'set up', fell: 'fall', fallen: 'fall', bound: 'bind', put: 'put', cut: 'cut', began: 'start', begun: 'start'
}

/** Base form of the first word when it is a verb. "tests for the parser" names a thing, so it has none. */
function leadingVerb(text: string): string | undefined {
  const [first = '', next = ''] = text.split(' ')
  if (/s$/i.test(first) && /^(for|of|in|on|to|and)$/i.test(next)) return undefined
  return toBase(first)
}

/** Base form of a verb in the past, third person or -ing form, or undefined when the word is no known verb. */
export function toBase(word: string): string | undefined {
  const w = word.toLowerCase()
  if (IRREGULAR[w]) return IRREGULAR[w]
  if (VERBS.has(w)) return w
  const candidates: string[] = []
  if (w.endsWith('ied') || w.endsWith('ies')) candidates.push(`${w.slice(0, -3)}y`)
  if (w.endsWith('ed')) candidates.push(w.slice(0, -2), w.slice(0, -1), w.slice(0, -3))
  if (w.endsWith('ing')) candidates.push(w.slice(0, -3), `${w.slice(0, -3)}e`, w.slice(0, -4))
  if (w.endsWith('es')) candidates.push(w.slice(0, -2))
  if (w.endsWith('s')) candidates.push(w.slice(0, -1))
  return candidates.find(c => c.length > 1 && VERBS.has(c))
}

// ---------------------------------------------------------------- spelling

const TYPOS: Record<string, string> = {
  teh: 'the', adn: 'and', wich: 'which', whcih: 'which', recieve: 'receive', recieved: 'received', seperate: 'separate',
  seperated: 'separated', seperator: 'separator', occured: 'occurred', occurence: 'occurrence', occurrance: 'occurrence',
  untill: 'until', sucess: 'success', succesful: 'successful', successfull: 'successful', succesfully: 'successfully',
  accross: 'across', adress: 'address', arguement: 'argument', begining: 'beginning', beleive: 'believe', calender: 'calendar',
  comming: 'coming', commited: 'committed', comitted: 'committed', completly: 'completely', definately: 'definitely',
  dependancy: 'dependency', dependancies: 'dependencies', dependecy: 'dependency', dependecies: 'dependencies', enviroment: 'environment',
  enviroments: 'environments', existant: 'existent', exisiting: 'existing', funtion: 'function', fucntion: 'function',
  funtionality: 'functionality', functionaltiy: 'functionality', guarentee: 'guarantee', immediatly: 'immediately',
  implmentation: 'implementation', implemetation: 'implementation', independant: 'independent', initialise: 'initialise',
  intial: 'initial', lenght: 'length', libary: 'library', maintainance: 'maintenance', neccessary: 'necessary', necesary: 'necessary',
  occassionally: 'occasionally', paramter: 'parameter', paramters: 'parameters', persistant: 'persistent', posible: 'possible',
  prefered: 'preferred', proccess: 'process', recieves: 'receives', refered: 'referred', referance: 'reference', relevent: 'relevant',
  reponse: 'response', repsonse: 'response', retreive: 'retrieve', sepcific: 'specific', similiar: 'similar', strng: 'string',
  tempalte: 'template', threshhold: 'threshold', truely: 'truly', unecessary: 'unnecessary', unneccessary: 'unnecessary',
  usefull: 'useful', valdiation: 'validation', vaildation: 'validation', verison: 'version', wierd: 'weird', wihch: 'which',
  widht: 'width', heigth: 'height', hight: 'height', retrun: 'return', reutrn: 'return', ture: 'true', flase: 'false',
  dont: 'don\'t', doesnt: 'doesn\'t', didnt: 'didn\'t', isnt: 'isn\'t', cant: 'can\'t', couldnt: 'couldn\'t', wouldnt: 'wouldn\'t',
  shouldnt: 'shouldn\'t', wasnt: 'wasn\'t', arent: 'aren\'t', thats: 'that\'s', im: 'I\'m', ive: 'I\'ve', i: 'I'
}

/** How tech terms are usually written. Keys are lowercase. */
const TERMS: Record<string, string> = Object.fromEntries(('API APIs URL URLs URI JSON YAML TOML CSV XML HTML CSS SCSS SQL HTTP HTTPS JWT OAuth UI UX '
  + 'CLI SDK SSR SSG SEO PDF PNG SVG JPEG GIF WebP CSP CORS DNS SSH TLS SSL CI CD PR README CHANGELOG TODO FAQ npm pnpm GitHub GitLab '
  + 'JavaScript TypeScript Node.js Vue Nuxt React Svelte Angular Python Docker Kubernetes iOS macOS Android Linux Windows WebGPU WebAssembly '
  + 'GraphQL REST PostgreSQL MySQL SQLite MongoDB Redis UTF-8 ID IDs').split(' ').map(t => [t.toLowerCase(), t]))
// "id" is too common as a word part, keep it only as a whole word in obvious places.
delete TERMS.id

function spell(text: string, notes: Set<string>): string {
  return text.replace(/[A-Za-z][\w.'-]*[A-Za-z0-9]|[A-Za-z]/g, (word, offset: number) => {
    const lower = word.toLowerCase()
    const typo = TYPOS[lower]
    if (typo && typo !== word) {
      if (lower !== 'i') notes.add(`Corrected the spelling of “${word}”`)
      return typo
    }
    // Leave identifiers such as fooBar, file names and paths alone.
    if (/[a-z][A-Z]|[./]\w/.test(word) && !TERMS[lower]) return word
    const term = TERMS[lower]
    if (term && term !== word && offset >= 0) {
      notes.add(`Wrote ${term} in its usual spelling`)
      return term
    }
    return word
  })
}

// ---------------------------------------------------------------- one change

const FILLER = /^(?:(?:ok(?:ay)?|so|well|basically|just|finally|now|also|then|quickly|simply|actually|hopefully|again)[,\s]+|(?:this|the) (?:commit|change|pr|patch|update|branch)\s+(?:will\s+|does\s+)?|(?:i|we)(?:'ve| have)?\s+(?:just\s+|finally\s+|now\s+)?|(?:i|we)'m\s+|(?:i|we) (?:am|are)\s+|wip:?\s+)/i
const PASSIVE = /^(.{2,60}?)\s+(?:is|are|was|were|has been|have been|got|gets|is now|are now|should now be|should be|now)\s+(?:now\s+)?(?:properly\s+|correctly\s+)?([a-z]+)\b(.*)$/i
const WORKS_AGAIN = /^(.{2,60}?)\s+(?:works?|working|is working|loads?|shows? up)\s+(?:again|now|properly|correctly)\b(.*)$/i

/** One change in imperative mood, filler removed. */
function cleanClause(raw: string, notes: Set<string>): string {
  let d = raw.trim()
    .replace(/\p{Extended_Pictographic}️?/gu, '')
    .replace(/^["'`*_\-•>\s]+|["'`*_\s]+$/g, '')
    .replace(/\s*\((?:wip|todo)\)/gi, '')
    .replace(/\s+(?:lol|haha|xd)\b/gi, '')
    .replace(/[.!?;:,\s]+$/, '')
    .replace(/\s+/g, ' ')
  for (let before = ''; before !== d;) {
    before = d
    d = d.replace(FILLER, '')
  }
  if (d !== raw.trim().replace(/[.!?;:,\s]+$/, '').replace(/\s+/g, ' ') && d.length < raw.trim().length - 1) notes.add('Removed filler words')

  const passive = PASSIVE.exec(d)
  const passiveVerb = passive && /(?:ed|en|wn|lt|ht|de)$/i.test(passive[2]!) ? toBase(passive[2]!) : undefined
  if (passive && passiveVerb && passive[1]!.split(' ').length <= 8 && !toBase(passive[1]!.split(' ')[0]!)) {
    d = `${passiveVerb} ${passive[1]!.replace(/^(?:the|a|an) /i, '')}${passive[3]}`.trim()
    notes.add('Rewrote the passive voice as an instruction')
  } else {
    const again = WORKS_AGAIN.exec(d)
    if (again) {
      d = `fix ${again[1]!.replace(/^(?:the|a|an) /i, '')}${again[2]}`.trim()
      notes.add('Rewrote the result as the fix')
    }
  }

  const [first = '', ...rest] = d.split(' ')
  const base = leadingVerb(d)
  if (base && base !== first.toLowerCase()) {
    d = [base, ...rest].join(' ')
    notes.add(`Changed “${first}” to the imperative “${base}”`)
  }
  d = d.replace(/\bin order to\b/gi, 'to').replace(/\ba (?:lot|bunch) of\b/gi, 'many')
  if (/^[A-Z][a-z]/.test(d)) d = d[0]!.toLowerCase() + d.slice(1)
  return d
}

/** Splits "add x and fix y" into its changes. A part only stands alone when it starts with a verb. */
function splitChanges(text: string): string[] {
  const pieces = text.split(/\s*;\s*|\.\s+(?=[A-Za-z])|,\s*(?:and\s+|also\s+|plus\s+)?|\s+(?:and|also|plus|as well as|&)\s+/i)
  const joints = text.match(/\s*;\s*|\.\s+(?=[A-Za-z])|,\s*(?:and\s+|also\s+|plus\s+)?|\s+(?:and|also|plus|as well as|&)\s+/gi) ?? []
  const parts: string[] = []
  pieces.forEach((piece, i) => {
    const firstWord = piece.trim().replace(FILLER, '').split(' ')[0] ?? ''
    const verb = toBase(firstWord)
    const words = piece.trim().split(' ')
    // "export of settings" is a thing, not a second change.
    if (i > 0 && verb && words.length >= 2 && words[1] !== 'of') parts.push(piece)
    else if (i > 0) parts[parts.length - 1] += joints[i - 1]! + piece
    else parts.push(piece)
  })
  return parts.map(p => p.trim()).filter(Boolean)
}

// ---------------------------------------------------------------- type, scope, verb

const VERB_TYPES: Record<string, CommitType> = {
  add: 'feat', implement: 'feat', introduce: 'feat', support: 'feat', allow: 'feat', enable: 'feat', create: 'feat', show: 'feat',
  fix: 'fix', prevent: 'fix', resolve: 'fix', correct: 'fix', handle: 'fix', guard: 'fix', avoid: 'fix', restore: 'fix',
  remove: 'refactor', delete: 'refactor', rename: 'refactor', move: 'refactor', extract: 'refactor', simplify: 'refactor', refactor: 'refactor',
  restructure: 'refactor', clean: 'refactor', reuse: 'refactor', unify: 'refactor', document: 'docs', speed: 'perf', optimize: 'perf',
  optimise: 'perf', cache: 'perf', memoize: 'perf', debounce: 'perf', bump: 'build', upgrade: 'build', downgrade: 'build', pin: 'build',
  install: 'build', format: 'style', lint: 'style', test: 'test', cover: 'test', mock: 'test', revert: 'revert', rollback: 'revert', undo: 'revert'
}

/** Verb for a description that names a thing or a problem instead of an action. */
function verbFor(type: CommitType, description: string): string {
  if (type === 'docs') return /\btypo/i.test(description) ? 'fix' : 'update'
  if (type === 'test') return 'add'
  return { feat: 'add', fix: 'fix', style: 'format', refactor: 'refactor', perf: 'improve', build: 'update', ci: 'update', chore: 'update', revert: 'revert' }[type]
}

const AREA = /\b(?:in|on|for|of) (?:the )?([a-z][\w-]{1,24}) (?:page|screen|view|module|component|service|endpoint|tool|form|dialog|modal|settings|menu|sidebar|header|footer|api|controller|store|plugin)\b/i
const SCOPE_RE = /^[a-z][\w./-]{0,24}$/i

// ---------------------------------------------------------------- result

export interface Header {
  type: CommitType
  scope: string
  breaking: boolean
  description: string
}

export interface Improved {
  header: Header
  /** Body paragraphs and bullets, already wrapped. */
  body: string[]
  footer: string[]
  /** What was changed, in the order it happened. */
  changes: string[]
  /** Things the rules cannot fix on their own. */
  hints: string[]
  /** The user named the type themselves. */
  explicitType: boolean
}

export function formatHeader(h: Header): string {
  return `${h.type}${h.scope ? `(${h.scope})` : ''}${h.breaking ? '!' : ''}: ${h.description}`
}

export function formatMessage(header: Header, body: string[], footer: string[]): string {
  return [formatHeader(header), body.join('\n'), footer.join('\n')].filter(Boolean).join('\n\n')
}

/** Wraps a paragraph at 72 characters; list items keep their indent. */
export function wrap(text: string, width = HEADER_MAX): string {
  const indent = /^[-*] /.test(text) ? '  ' : ''
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line)
      line = indent + word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  if (line) lines.push(line)
  return lines.join('\n')
}

function sentence(text: string): string {
  const t = text.trim().replace(/[.,;:\s]+$/, '')
  return t ? `${t[0]!.toUpperCase()}${t.slice(1)}.` : ''
}

/**
 * Makes the description fit the header. Order: move a reason clause to the
 * body, then brackets, then drop articles, then cut at a word boundary.
 * Returns what went to the body.
 */
function fit(h: Header, notes: Set<string>): { header: Header, moved: string[] } {
  const room = HEADER_MAX - formatHeader({ ...h, description: '' }).length
  const moved: string[] = []
  let d = h.description
  /** Moves the clause from the first of these words on into the body. */
  const moveClause = (words: string) => {
    const m = new RegExp(`\\s+(${words})\\s+(.+)$`, 'i').exec(d)
    if (d.length <= room || !m || m.index < 12) return
    moved.unshift(sentence(`${m[1]} ${m[2]}`))
    d = d.slice(0, m.index)
    notes.add('Moved part of the sentence into the body to keep the summary short')
  }
  moveClause('because|since|due to|so that|to make sure|to ensure|otherwise')
  if (d.length > room) {
    const shorter = d.replace(/\s+(?:the|a|an)\s+/gi, ' ')
    if (shorter !== d) {
      d = shorter
      notes.add('Dropped articles to fit 72 characters')
    }
  }
  const bracket = /\s*\(([^)]+)\)/.exec(d)
  if (d.length > room && bracket) {
    moved.push(sentence(bracket[1]!))
    d = d.replace(bracket[0], '')
    notes.add('Moved the details in brackets into the body')
  }
  moveClause('which|as|so')
  moveClause('when|after|if|while|where|by|with')
  if (d.length > room) {
    let cut = d.slice(0, room + 1)
    cut = cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(room * 0.6)))
    cut = cut.replace(/\s+(and|or|with|for|to|in|of|on|at|by|from|when|if)$/i, '').replace(/[,;:\s-]+$/, '')
    moved.unshift(sentence(d))
    d = cut
    notes.add('Shortened the summary; the full sentence is in the body')
  }
  return { header: { ...h, description: d }, moved }
}

const GERMAN = /[äöüß]|\b(und|der|die|das|nicht|mit|beim|wenn|ist|wurde|wird|für|auf|von|behoben|hinzugefügt|entfernt|aktualisiert|fehler|jetzt|neue?)\b/gi
const VAGUE = /\b(stuff|things|some changes|minor changes|misc(ellaneous)?|various|wip|changes|update code|fix(ed)? (it|this|that|bug|bugs|issue|issues))\b/i

/** The whole pipeline. Empty input gives undefined. */
export function improveMessage(input: string): Improved | undefined {
  const notes = new Set<string>()
  const hints: string[] = []
  const lines = input.replace(/\r/g, '').split('\n').map(l => l.trim())
  const start = lines.findIndex(Boolean)
  if (start < 0) return undefined

  // A list of changes without a summary: every item is a change.
  const bulletsOnly = lines.slice(start).filter(Boolean).every(l => /^[-*•] /.test(l))
  let summary = bulletsOnly ? lines.slice(start).filter(Boolean).map(l => l.replace(/^[-*•] /, '')).join('; ') : lines[start]!
  const bodyLines = bulletsOnly ? [] : lines.slice(start + 1)

  // --- 1. prefixes
  let type: CommitType | undefined
  let scope = ''
  let breaking = false
  const prefix = /^(\w[\w-]*)\s*(?:\(([^)]*)\))?\s*(!)?\s*:\s*(.+)$/.exec(summary)
  if (prefix && TYPE_ALIASES[prefix[1]!.toLowerCase()]) {
    type = TYPE_ALIASES[prefix[1]!.toLowerCase()]
    if (prefix[1] !== type) notes.add(`Used the type “${type}” for “${prefix[1]}”`)
    scope = (prefix[2] ?? '').trim()
    breaking = !!prefix[3]
    summary = prefix[4]!
  } else if (prefix && SCOPE_RE.test(prefix[1]!) && !toBase(prefix[1]!) && !prefix[2]) {
    scope = prefix[1]!
    summary = prefix[4]!
    notes.add(`Used “${scope}” as the scope`)
  } else {
    const bracket = /^\[([\w./ -]{1,24})\]\s*(.+)$/.exec(summary)
    const bare = /^(feat|feature|bugfix|hotfix|docs|chore|perf|ci)\b[\s-]+(.+)$/i.exec(summary)
    if (bracket) {
      scope = bracket[1]!.trim().replace(/\s+/g, '-')
      summary = bracket[2]!
      notes.add(`Used “${scope}” as the scope`)
    } else if (bare) {
      type = TYPE_ALIASES[bare[1]!.toLowerCase()]
      summary = bare[2]!
      notes.add(`Used “${bare[1]}” as the type`)
    }
  }

  // --- 2. footer data
  const footer: string[] = []
  const closing: string[] = []
  const refs: string[] = []
  summary = summary.replace(/[,;(]?\s*\b(?:(close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?|see|for)\s+)?(#\d+|\b[A-Z][A-Z0-9]+-\d+)\)?/gi, (_m, keyword: string | undefined, id: string) => {
    (keyword && /^(close|fix|resolve)/i.test(keyword) ? closing : refs).push(id)
    return ''
  })
  if (closing.length) footer.push(`Closes ${closing.join(', ')}`)
  if (refs.length) footer.push(`Refs: ${refs.join(', ')}`)
  if (closing.length || refs.length) notes.add('Moved the issue reference into the footer')
  const breakingRe = /\s*\(?\b(?:breaking(?: change)?|bc break)\b\)?[:!]?\s*/i
  if (breakingRe.test(summary)) {
    breaking = true
    summary = summary.replace(breakingRe, ' ').trim()
  }

  const german = (summary.match(GERMAN) ?? []).length >= 2
  if (german) hints.push('This looks like German. The rules only understand English; write the message in English for a proper result.')

  // --- 3. + 4. split and clean each change
  const changes = (german ? [summary] : splitChanges(summary)).map(c => spell(german ? c.trim() : cleanClause(c, notes), notes)).filter(c => c.length >= 2)
  if (!changes.length) return undefined
  if (changes.length > 1) {
    notes.add(`Split ${changes.length} changes: the first is the summary, the others are listed in the body`)
    hints.push('Several changes in one commit. Separate commits are easier to review and to revert.')
  }

  // --- 5. type and scope
  let description = changes[0]!
  const firstVerb = leadingVerb(description)
  const guessed = !type
  type ??= (typeFromText(description)?.type ?? (firstVerb ? VERB_TYPES[firstVerb] : undefined) ?? typeFromText(summary)?.type ?? 'chore')
  if (guessed) notes.add(`Picked the type “${type}” from the wording`)
  if (!scope) {
    const area = AREA.exec(description)
    if (area && !toBase(area[1]!)) scope = area[1]!.toLowerCase()
    else if (type === 'build' && /\b(dependenc(y|ies)|deps|bump|upgrade|downgrade)\b/i.test(description)) scope = 'deps'
    if (scope) notes.add(`Used “${scope}” as the scope`)
  }
  scope = scope.toLowerCase().replace(/[^\w./-]+/g, '-')

  // --- 6. a thing or a problem gets the verb of its type
  if (type === 'fix' && /^fix\s+(?!(?:a|an|the|bug|bugs|issue|issues|problem|for|it|this|that)\b)\S+\s+\S/i.test(description)) {
    // "fix: fix login error" says it twice; the type already is the verb.
    description = description.replace(/^fix\s+/i, '')
    notes.add('Dropped the verb “fix”, the type already says it')
  } else if (!german && type !== 'fix' && !leadingVerb(description)) {
    description = `${verbFor(type, description)} ${description}`
    notes.add('Started the summary with a verb')
  }

  if (/^[A-Z][a-z]/.test(description)) description = description[0]!.toLowerCase() + description.slice(1)

  // --- 7. length
  const { header, moved } = fit({ type, scope, breaking, description }, notes)
  if (breaking) footer.unshift(`BREAKING CHANGE: ${sentence(moved[0] ?? description).replace(/\.$/, '')}`)

  const body: string[] = []
  if (moved.length) body.push(wrap(moved.join(' ')))
  if (changes.length > 1) body.push(changes.slice(1).map(c => wrap(`- ${c[0]!.toUpperCase()}${c.slice(1)}`)).join('\n'))
  const userBody = spell(bodyLines.join('\n').trim(), notes)
  if (userBody) body.push(...userBody.split(/\n\s*\n/).map(p => /^[-*] /m.test(p) ? p.split('\n').map(l => wrap(l)).join('\n') : wrap(p.replace(/\n/g, ' '))))

  if (VAGUE.test(summary)) hints.push('Vague words like “stuff” or “changes” say little. Name what changed and where.')
  if (header.description.split(' ').length < 3) hints.push('Very short. A few more words about what changed help reviewers.')

  return { header, body, footer, changes: [...notes], hints, explicitType: !guessed }
}

export interface Check {
  label: string
  ok: boolean
}

/** The rules of Conventional Commits and common style, for the checklist under the result. */
export function checkHeader(header: string): Check[] {
  const m = /^(\w+)(\(([\w./-]+)\))?(!)?: (.+)$/.exec(header)
  const description = m?.[5] ?? ''
  const first = description.split(' ')[0] ?? ''
  const base = toBase(first)
  return [
    { label: 'type(scope): description', ok: !!m && (COMMIT_TYPES as readonly string[]).includes(m[1]!) },
    { label: `At most ${HEADER_MAX} characters`, ok: header.length <= HEADER_MAX },
    { label: 'Starts lowercase', ok: !!description && !/^[A-ZÄÖÜ][a-zäöüß]/.test(description) },
    { label: 'No period at the end', ok: !!description && !/[.!]$/.test(description) },
    // A summary may start with a noun ("fix: login error …"); a verb must be in the imperative.
    { label: 'Imperative mood', ok: !!description && (!base || base === first.toLowerCase()) }
  ]
}
