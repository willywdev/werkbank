import type { ToolCategory, ToolDefinition } from '../tools/types'

/** Lowercase without diacritics, so “Café” matches “cafe”. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

function haystack(tool: ToolDefinition, categoryLabel: string): string {
  return normalizeSearchText([tool.name, tool.description, categoryLabel, ...tool.keywords].join(' '))
}

/**
 * Filters tools by a search query. Every word of the query must appear in the
 * name, description, category or keywords. Name matches are sorted first.
 */
export function searchTools(
  tools: readonly ToolDefinition[],
  query: string,
  categories: readonly ToolCategory[] = []
): ToolDefinition[] {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean)
  if (terms.length === 0) {
    return [...tools]
  }
  const labels = new Map(categories.map(category => [category.id, category.label]))
  const scored = tools
    .map((tool, index) => {
      const text = haystack(tool, labels.get(tool.category) ?? '')
      if (!terms.every(term => text.includes(term))) {
        return undefined
      }
      const name = normalizeSearchText(tool.name)
      const nameHits = terms.filter(term => name.includes(term)).length
      return { tool, index, nameHits }
    })
    .filter(entry => entry !== undefined)
  scored.sort((a, b) => b.nameHits - a.nameHits || a.index - b.index)
  return scored.map(entry => entry.tool)
}
