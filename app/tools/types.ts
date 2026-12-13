import type { Component } from 'vue'

export type ToolCategoryId
  = | 'generatoren'
    | 'kodierung'
    | 'entwicklung'
    | 'text'
    | 'zeit'
    | 'rechner'
    | 'geo'

/** Theme-Farben aus app.config.ts, die eine Kategorie tragen kann. */
export type ToolColor
  = | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'accent'
    | 'info'
    | 'success'
    | 'warning'

export interface ToolCategory {
  id: ToolCategoryId
  label: string
  icon: string
  color: ToolColor
}

export interface ToolDefinition {
  /** Eindeutige, URL-taugliche Kennung. Route: /tools/<id> */
  id: string
  name: string
  description: string
  category: ToolCategoryId
  icon: string
  /** Zusätzliche Suchbegriffe (Synonyme, englische Begriffe, Abkürzungen). */
  keywords: string[]
  /** Lazy geladene Tool-Komponente. Wird erst auf der Tool-Seite geladen. */
  component: () => Promise<Component | { default: Component }>
}
