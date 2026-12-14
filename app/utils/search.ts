import type { ToolCategory, ToolDefinition } from '../tools/types'

/** Lowercase without diacritics, so “Café” matches “cafe” and “Maß” matches “mass”. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

/** Filler words in English and German queries like “jpg to pdf” or “bild in pdf umwandeln”. */
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'to', 'into', 'in', 'of', 'for', 'my', 'and', 'with', 'as', 'from',
  'ein', 'eine', 'einen', 'einer', 'der', 'die', 'das', 'den', 'zu', 'zum', 'zur', 'im',
  'mein', 'meine', 'von', 'fur', 'und', 'mit', 'als', 'ich', 'will', 'mochte', 'wie', 'kann'
])

function queryTerms(query: string): string[] {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean)
  const meaningful = terms.filter(term => !STOP_WORDS.has(term))
  return meaningful.length > 0 ? meaningful : terms
}

/** Optimal string alignment distance: edits, where swapping two neighbours counts as one. */
function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) rows[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2]![j - 2]! + 1)
      }
      rows[i]![j] = best
    }
  }
  return rows[a.length]![b.length]!
}

/** A typo, a word still being typed with a typo, or a plural of a known word. */
function fuzzyMatches(term: string, words: readonly string[]): boolean {
  if (term.length < 3) {
    return false
  }
  const allowed = term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0
  return words.some((word) => {
    // “bilder” finds “bild”, “pdfs” finds “pdf”
    if (word.length >= 3 && term.startsWith(word) && term.length - word.length <= 2) {
      return true
    }
    if (allowed === 0 || word.length < term.length - allowed) {
      return false
    }
    if (editDistance(term, word) <= allowed) {
      return true
    }
    return term.length >= 5 && word.length > term.length && editDistance(term, word.slice(0, term.length)) <= allowed
  })
}

interface Indexed {
  tool: ToolDefinition
  index: number
  name: string
  text: string
  words: string[]
}

/** How well a term fits a tool: 3 in the name, 2 anywhere, 1 with a typo, 0 not at all. */
function termScore(term: string, entry: Indexed): number {
  if (entry.name.includes(term)) return 3
  if (entry.text.includes(term)) return 2
  return fuzzyMatches(term, entry.words) ? 1 : 0
}

function score(tools: readonly ToolDefinition[], query: string, categories: readonly ToolCategory[]) {
  const terms = queryTerms(query)
  const labels = new Map(categories.map(category => [category.id, category.label]))
  return {
    terms,
    entries: tools.map((tool, index) => {
      const categoryLabels = [tool.category, ...(tool.also ?? [])].map(id => labels.get(id) ?? '')
      const text = normalizeSearchText([tool.name, tool.description, ...categoryLabels, ...tool.keywords].join(' '))
      const entry: Indexed = { tool, index, name: normalizeSearchText(tool.name), text, words: [...new Set(text.split(/[^a-z0-9]+/).filter(Boolean))] }
      const scores = terms.map(term => termScore(term, entry))
      return { tool, index, scores, total: scores.reduce((sum, value) => sum + value, 0) }
    })
  }
}

type Scored = ReturnType<typeof score>['entries'][number]

const byRelevance = (a: Scored, b: Scored) => b.total - a.total || a.index - b.index

/**
 * Filters tools by a search query. Every word of the query must appear in the
 * name, description, categories or keywords; filler words like “to” or “zu”
 * are ignored. Only when nothing matches exactly are typos forgiven. Name
 * matches are sorted first.
 */
export function searchTools(
  tools: readonly ToolDefinition[],
  query: string,
  categories: readonly ToolCategory[] = []
): ToolDefinition[] {
  const { terms, entries } = score(tools, query, categories)
  if (terms.length === 0) {
    return [...tools]
  }
  const exact = entries.filter(entry => entry.scores.every(value => value >= 2))
  const matches = exact.length > 0 ? exact : entries.filter(entry => entry.scores.every(value => value >= 1))
  return matches.sort(byRelevance).map(entry => entry.tool)
}

/**
 * The tools closest to a query that has no full match: those that match at
 * least one word, the most words first.
 */
export function closestTools(
  tools: readonly ToolDefinition[],
  query: string,
  categories: readonly ToolCategory[] = [],
  limit = 6
): ToolDefinition[] {
  const { entries } = score(tools, query, categories)
  const hits = (entry: Scored) => entry.scores.filter(value => value > 0).length
  return entries
    .filter(entry => hits(entry) > 0)
    .sort((a, b) => hits(b) - hits(a) || byRelevance(a, b))
    .slice(0, limit)
    .map(entry => entry.tool)
}
