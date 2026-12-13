import { describe, expect, it } from 'vitest'
import type { ToolCategory, ToolDefinition } from '../app/tools/types'
import { groupToolsByCategory, normalizeSearchText, searchTools } from '../app/utils/search'

const component = () => Promise.resolve({})

const tools: ToolDefinition[] = [
  { id: 'hash', name: 'Hash Generator', description: 'SHA checksums', category: 'encoding', icon: 'i-lucide-hash', keywords: ['sha256', 'digest'], component },
  { id: 'password', name: 'Password Generator', description: 'Secure random passwords', category: 'generators', icon: 'i-lucide-key', keywords: ['passphrase'], component },
  { id: 'text', name: 'Text Tools', description: 'Upper and lower case', category: 'text', icon: 'i-lucide-type', keywords: ['generator of nothing', 'café'], component }
]

const categories: ToolCategory[] = [
  { id: 'generators', label: 'Generators', icon: '', color: 'primary' },
  { id: 'encoding', label: 'Encoding & Hashing', icon: '', color: 'primary' },
  { id: 'text', label: 'Text', icon: '', color: 'primary' }
]

describe('normalizeSearchText', () => {
  it('removes diacritics and case', () => {
    expect(normalizeSearchText('  Café ÉCOLE ')).toBe('cafe ecole')
  })
})

describe('searchTools', () => {
  it('returns all tools for an empty query', () => {
    expect(searchTools(tools, '   ')).toHaveLength(3)
  })

  it('matches keywords', () => {
    expect(searchTools(tools, 'SHA256').map(t => t.id)).toEqual(['hash'])
  })

  it('matches without diacritics', () => {
    expect(searchTools(tools, 'cafe').map(t => t.id)).toEqual(['text'])
  })

  it('matches the category label', () => {
    expect(searchTools(tools, 'hashing', categories).map(t => t.id)).toEqual(['hash'])
  })

  it('requires every word of the query', () => {
    expect(searchTools(tools, 'password sha')).toEqual([])
  })

  it('sorts name matches first', () => {
    expect(searchTools(tools, 'generator').map(t => t.id)).toEqual(['hash', 'password', 'text'])
    expect(searchTools(tools, 'lower').map(t => t.id)).toEqual(['text'])
  })

  it('returns an empty list without matches', () => {
    expect(searchTools(tools, 'xyz')).toEqual([])
  })
})

describe('groupToolsByCategory', () => {
  it('groups in category order and drops empty groups', () => {
    const groups = groupToolsByCategory([tools[0]!, tools[1]!], categories)
    expect(groups.map(g => g.category.id)).toEqual(['generators', 'encoding'])
    expect(groups[0]!.tools.map(t => t.id)).toEqual(['password'])
  })

  it('returns no groups without tools', () => {
    expect(groupToolsByCategory([], categories)).toEqual([])
  })
})
