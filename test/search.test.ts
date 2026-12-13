import { describe, expect, it } from 'vitest'
import type { ToolCategory, ToolDefinition } from '../app/tools/types'
import { groupToolsByCategory, normalizeSearchText, searchTools } from '../app/utils/search'

const component = () => Promise.resolve({})

const tools: ToolDefinition[] = [
  { id: 'hash', name: 'Hash-Generator', description: 'SHA-Prüfsummen', category: 'kodierung', icon: 'i-lucide-hash', keywords: ['sha256', 'checksum'], component },
  { id: 'passwort', name: 'Passwort-Generator', description: 'Sichere Zufallspasswörter', category: 'generatoren', icon: 'i-lucide-key', keywords: ['password'], component },
  { id: 'text', name: 'Text-Werkzeuge', description: 'Groß- und Kleinschreibung', category: 'text', icon: 'i-lucide-type', keywords: ['generator für nichts'], component }
]

const categories: ToolCategory[] = [
  { id: 'generatoren', label: 'Generatoren', icon: '', color: 'primary' },
  { id: 'kodierung', label: 'Kodieren & Hashen', icon: '', color: 'primary' },
  { id: 'text', label: 'Text', icon: '', color: 'primary' }
]

describe('normalizeSearchText', () => {
  it('entfernt Akzente und Großschreibung', () => {
    expect(normalizeSearchText('  Prüfsümme ÉCOLE ')).toBe('prufsumme ecole')
  })

  it('wandelt ß in ss', () => {
    expect(normalizeSearchText('Groß')).toBe('gross')
  })
})

describe('searchTools', () => {
  it('liefert bei leerer Anfrage alle Tools', () => {
    expect(searchTools(tools, '   ')).toHaveLength(3)
  })

  it('findet über Suchbegriffe', () => {
    expect(searchTools(tools, 'SHA256').map(t => t.id)).toEqual(['hash'])
  })

  it('findet ohne Umlaute', () => {
    expect(searchTools(tools, 'prufsummen').map(t => t.id)).toEqual(['hash'])
  })

  it('findet über die Kategorie', () => {
    expect(searchTools(tools, 'hashen', categories).map(t => t.id)).toEqual(['hash'])
  })

  it('verlangt alle Wörter der Anfrage', () => {
    expect(searchTools(tools, 'passwort sha')).toEqual([])
  })

  it('sortiert Namenstreffer nach vorn', () => {
    expect(searchTools(tools, 'generator').map(t => t.id)).toEqual(['hash', 'passwort', 'text'])
    expect(searchTools(tools, 'gross').map(t => t.id)).toEqual(['text'])
  })

  it('liefert leere Liste ohne Treffer', () => {
    expect(searchTools(tools, 'xyz')).toEqual([])
  })
})

describe('groupToolsByCategory', () => {
  it('gruppiert in Kategorie-Reihenfolge und lässt leere Gruppen weg', () => {
    const groups = groupToolsByCategory([tools[0]!, tools[1]!], categories)
    expect(groups.map(g => g.category.id)).toEqual(['generatoren', 'kodierung'])
    expect(groups[0]!.tools.map(t => t.id)).toEqual(['passwort'])
  })

  it('liefert keine Gruppen ohne Tools', () => {
    expect(groupToolsByCategory([], categories)).toEqual([])
  })
})
