import { describe, expect, it } from 'vitest'
import type { ToolCategory, ToolDefinition } from '../app/tools/types'
import { normalizeSearchText, searchTools } from '../app/utils/search'

const component = () => Promise.resolve({})

const tools: ToolDefinition[] = [
  { id: 'hash', code: 'X', name: 'Hash Generator', description: 'SHA checksums', category: 'encoding', icon: 'i-pixelarticons-hash', keywords: ['sha256', 'digest'], component },
  { id: 'password', code: 'X', name: 'Password Generator', description: 'Secure random passwords', category: 'generators', icon: 'i-pixelarticons-key', keywords: ['passphrase'], component },
  { id: 'text', code: 'X', name: 'Text Tools', description: 'Upper and lower case', category: 'text', icon: 'i-pixelarticons-text-start-t', keywords: ['generator of nothing', 'café'], component }
]

const categories: ToolCategory[] = [
  { id: 'generators', label: 'Generators', description: '', icon: '', accent: '#000000' },
  { id: 'encoding', label: 'Encoding & Hashing', description: '', icon: '', accent: '#000000' },
  { id: 'text', label: 'Text', description: '', icon: '', accent: '#000000' }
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
