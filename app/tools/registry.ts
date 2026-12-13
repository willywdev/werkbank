import type { ToolCategory, ToolDefinition } from './types'

/**
 * Zentrale Liste aller Werkzeuge. Ein neues Tool wird nur hier eingetragen:
 * Startseite, Suche, Routing und Vorrendern lesen alles aus dieser Liste.
 */

/** Kategorien in der Reihenfolge, in der sie auf der Startseite erscheinen. */
export const categories: ToolCategory[] = [
  { id: 'generatoren', label: 'Generatoren', icon: 'i-lucide-sparkles', color: 'primary' },
  { id: 'kodierung', label: 'Kodieren & Hashen', icon: 'i-lucide-binary', color: 'secondary' },
  { id: 'entwicklung', label: 'Entwicklung', icon: 'i-lucide-code', color: 'info' },
  { id: 'text', label: 'Text', icon: 'i-lucide-type', color: 'accent' },
  { id: 'zeit', label: 'Datum & Zeit', icon: 'i-lucide-calendar-clock', color: 'warning' },
  { id: 'rechner', label: 'Rechnen & Umrechnen', icon: 'i-lucide-calculator', color: 'tertiary' },
  { id: 'geo', label: 'Geo', icon: 'i-lucide-map', color: 'success' }
]

export const tools: ToolDefinition[] = []

export function findTool(id: string): ToolDefinition | undefined {
  return tools.find(tool => tool.id === id)
}
