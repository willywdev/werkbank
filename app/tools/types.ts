import type { Component } from 'vue'

export type ToolCategoryId
  = | 'generators'
    | 'encoding'
    | 'development'
    | 'text'
    | 'time'
    | 'calculators'
    | 'files'
    | 'geo'

/** Theme colors from app.config.ts that a category can use. */
export type ToolColor
  = | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'quaternary'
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
  /** Unique, URL-safe identifier. Route: /tools/<id> */
  id: string
  name: string
  description: string
  category: ToolCategoryId
  icon: string
  /** Additional search terms (synonyms, abbreviations). */
  keywords: string[]
  /** Lazily loaded tool component. Only loaded on the tool page. */
  component: () => Promise<Component | { default: Component }>
}
