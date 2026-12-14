import { describe, expect, it } from 'vitest'
import { categories, findCategory, findTool, legacyCategories, popularTasks, relatedTools, tools, toolsInCategory } from '../app/tools/registry'

describe('registry', () => {
  it('lists featured tools first, further categories after the main ones', () => {
    const text = toolsInCategory('text').map(t => t.id)
    expect(text.slice(0, 3)).toEqual(['text', 'ocr', 'diff'])
    expect(text.indexOf('json')).toBeGreaterThan(text.indexOf('markdown'))
  })

  it('features three tools that are listed in their category', () => {
    for (const category of categories) {
      expect(category.featured, category.id).toHaveLength(3)
      const listed = toolsInCategory(category.id).map(t => t.id)
      for (const id of category.featured) {
        expect(listed, category.id).toContain(id)
      }
    }
  })

  it('lists redaction wherever people look for it', () => {
    const redact = findTool('redact')!
    expect([redact.category, ...(redact.also ?? [])].sort()).toEqual(['images', 'pdf', 'privacy'])
  })

  it('sends old category links to a current category', () => {
    for (const [old, id] of legacyCategories) {
      expect(findCategory(old), old).toBeUndefined()
      expect(findCategory(id), old).toBeDefined()
    }
  })

  it('only uses known categories, never the main one twice', () => {
    const ids = new Set(categories.map(c => c.id))
    for (const tool of tools) {
      for (const id of tool.also ?? []) {
        expect(ids.has(id)).toBe(true)
        expect(id).not.toBe(tool.category)
      }
    }
  })

  it('points popular tasks at real tools', () => {
    for (const task of popularTasks) {
      expect(findTool(task.tool), task.tool).toBeDefined()
    }
  })

  it('finds related tools for every tool', () => {
    for (const tool of tools) {
      const related = relatedTools(tool)
      expect(related.length, tool.id).toBeGreaterThanOrEqual(2)
      expect(related).not.toContain(tool)
    }
    expect(relatedTools(findTool('pdf-compress')!).map(t => t.id)).toContain('pdf-tools')
  })
})
