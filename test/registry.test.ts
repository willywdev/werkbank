import { describe, expect, it } from 'vitest'
import { categories, findTool, popularTasks, relatedTools, tools, toolsInCategory } from '../app/tools/registry'

describe('registry', () => {
  it('lists further categories after the main ones', () => {
    const text = toolsInCategory('text').map(t => t.id)
    expect(text[0]).toBe('text')
    expect(text).toContain('diff')
    expect(text.indexOf('diff')).toBeGreaterThan(text.indexOf('markdown'))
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
