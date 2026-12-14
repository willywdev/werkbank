import { describe, expect, it } from 'vitest'
import type { ToolCategory, ToolDefinition } from '../app/tools/types'
import { closestTools, normalizeSearchText, searchTools } from '../app/utils/search'

const component = () => Promise.resolve({})

const tools: ToolDefinition[] = [
  { id: 'hash', code: 'X', name: 'Hash Generator', description: 'SHA checksums', category: 'privacy', icon: 'i-pixelarticons-hash', keywords: ['sha256', 'digest'], component },
  { id: 'password', code: 'X', name: 'Password Generator', description: 'Secure random passwords', category: 'development', icon: 'i-pixelarticons-key', keywords: ['passphrase'], component },
  { id: 'text', code: 'X', name: 'Text Tools', description: 'Upper and lower case', category: 'text', icon: 'i-pixelarticons-text-start-t', keywords: ['generator of nothing', 'café'], component }
]

const categories: ToolCategory[] = [
  { id: 'development', label: 'Generators', description: '', icon: '', accent: '#000000', featured: [] },
  { id: 'privacy', label: 'Encoding & Hashing', description: '', icon: '', accent: '#000000', featured: [] },
  { id: 'text', label: 'Text', description: '', icon: '', accent: '#000000', featured: [] }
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

describe('searchTools with the real registry', async () => {
  const { categories: all, tools: registry } = await import('../app/tools/registry')
  const top = (query: string) => searchTools(registry, query, all)[0]?.id

  it('finds tools by German tasks', () => {
    expect(top('pdf verkleinern')).toBe('pdf-compress')
    expect(top('unterschrift')).toBe('pdf-sign')
    expect(top('freistellen')).toBe('background-remover')
    expect(top('Hintergrund entfernen')).toBe('background-remover')
    expect(top('bild in pdf umwandeln')).toBe('images-to-pdf')
    expect(top('wörter zählen')).toBe('text')
    expect(top('mehrwertsteuer')).toBe('percentage')
  })

  it('ignores filler words', () => {
    expect(top('jpg to pdf')).toBe('images-to-pdf')
  })

  it('forgives typos and plurals', () => {
    expect(top('pasword')).toBe('password')
    expect(top('unterschirft')).toBe('pdf-sign')
    expect(searchTools(registry, 'bilder', all).map(t => t.id)).toContain('image-converter')
  })

  it('does not fall back to typos when there is an exact match', () => {
    expect(searchTools(registry, 'data', all).map(t => t.id)).not.toContain('date-calculator')
  })
})

describe('closestTools', () => {
  it('returns partial matches, most words first', () => {
    expect(searchTools(tools, 'password sha')).toEqual([])
    expect(closestTools(tools, 'password sha').map(t => t.id)).toEqual(['password', 'hash'])
  })

  it('returns nothing for nonsense', () => {
    expect(closestTools(tools, 'xyzzy')).toEqual([])
  })
})
