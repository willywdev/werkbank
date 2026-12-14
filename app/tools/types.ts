import type { Component } from 'vue'

export type ToolCategoryId
  = | 'pdf'
    | 'images'
    | 'privacy'
    | 'text'
    | 'ai'
    | 'development'
    | 'convert'
    | 'geo'

export interface ToolCategory {
  id: ToolCategoryId
  label: string
  /** One short line that sums up the tools in the category. */
  description: string
  icon: string
  /** Identity color of the category (hex), used on its tile and hover states. */
  accent: string
  /** Tool ids listed first and shown as examples on the category card. */
  featured: string[]
}

export interface ToolDefinition {
  /** Unique, URL-safe identifier. Route: /tools/<id> */
  id: string
  /** Short label for the keycap on cards, e.g. SHA or B64. */
  code: string
  name: string
  description: string
  /** Main category: breadcrumb, color and the label on search results. */
  category: ToolCategoryId
  /** Further categories the tool is listed in, e.g. Text Diff also under Text. */
  also?: ToolCategoryId[]
  icon: string
  /**
   * Additional search terms: synonyms, abbreviations and the tasks people type,
   * in English and German (e.g. "pdf verkleinern").
   */
  keywords: string[]
  /** Lazily loaded tool component. Only loaded on the tool page. */
  component: () => Promise<Component | { default: Component }>
}

/** A common task on the home page that leads straight to its tool. */
export interface PopularTask {
  label: string
  tool: string
}
