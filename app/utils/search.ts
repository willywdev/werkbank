import type { ToolCategory, ToolCategoryId, ToolDefinition } from '../tools/types'

/** Kleinbuchstaben, ohne Akzente; ß wird zu ss, damit „Groß“ und „gross“ passen. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

function haystack(tool: ToolDefinition, categoryLabel: string): string {
  return normalizeSearchText([tool.name, tool.description, categoryLabel, ...tool.keywords].join(' '))
}

/**
 * Filtert Tools nach einer Suchanfrage. Jedes Wort der Anfrage muss im Namen,
 * in der Beschreibung, der Kategorie oder den Suchbegriffen vorkommen.
 * Treffer im Namen werden nach vorn sortiert.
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

export interface ToolGroup {
  category: ToolCategory
  tools: ToolDefinition[]
}

/** Gruppiert Tools nach Kategorie in der vorgegebenen Reihenfolge; leere Gruppen entfallen. */
export function groupToolsByCategory(
  tools: readonly ToolDefinition[],
  categories: readonly ToolCategory[]
): ToolGroup[] {
  const byCategory = new Map<ToolCategoryId, ToolDefinition[]>()
  for (const tool of tools) {
    const list = byCategory.get(tool.category) ?? []
    list.push(tool)
    byCategory.set(tool.category, list)
  }
  return categories
    .map(category => ({ category, tools: byCategory.get(category.id) ?? [] }))
    .filter(group => group.tools.length > 0)
}
