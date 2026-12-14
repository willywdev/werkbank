import type { Component } from 'vue'

export type ToolCategoryId
  = | 'ai'
    | 'generators'
    | 'encoding'
    | 'development'
    | 'text'
    | 'time'
    | 'calculators'
    | 'files'
    | 'geo'

export interface ToolCategory {
  id: ToolCategoryId
  label: string
  /** One short line that sums up the tools in the category. */
  description: string
  icon: string
  /** Identity color of the category (hex), used on its tile and hover states. */
  accent: string
}

export interface ToolDefinition {
  /** Unique, URL-safe identifier. Route: /tools/<id> */
  id: string
  /** Short label for the keycap on cards, e.g. SHA or B64. */
  code: string
  name: string
  description: string
  category: ToolCategoryId
  icon: string
  /** Additional search terms (synonyms, abbreviations). */
  keywords: string[]
  /** Lazily loaded tool component. Only loaded on the tool page. */
  component: () => Promise<Component | { default: Component }>
}
