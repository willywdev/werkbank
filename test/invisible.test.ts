import { describe, expect, it } from 'vitest'
import { cleanText, decodeTagText, findSuspicious } from '../app/utils/invisible'

describe('findSuspicious', () => {
  it('finds zero-width, bidi, space and control characters with their position', () => {
    const found = findSuspicious('a​b‮c d\u0007')
    expect(found.map(f => [f.index, f.kind, f.name])).toEqual([
      [1, 'zero-width', 'Zero width space'],
      [3, 'bidi', 'Right-to-left override'],
      [5, 'space', 'No-break space'],
      [7, 'control', 'Control character U+0007']
    ])
  })

  it('reports tag characters and decodes the hidden text', () => {
    const hidden = [...'hi'].map(c => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join('')
    const text = `Hello${hidden}`
    expect(findSuspicious(text).every(f => f.kind === 'tag')).toBe(true)
    expect(decodeTagText(text)).toBe('hi')
  })

  it('ignores normal text, tabs, newlines and joiners inside emoji', () => {
    expect(findSuspicious('Grüße\tdich\n👩‍💻')).toEqual([])
  })

  it('reports typographic quotes and dashes', () => {
    expect(findSuspicious('„Hi“ – ok').map(f => f.kind)).toEqual(['typography', 'typography', 'typography'])
  })
})

describe('cleanText', () => {
  const all = { removeInvisible: true, normalizeSpaces: true, asciiPunctuation: true }

  it('removes invisible characters and normalizes spaces and punctuation', () => {
    expect(cleanText('a​b c “d” – e…', all)).toBe('ab c "d" - e...')
  })

  it('keeps emoji sequences intact', () => {
    expect(cleanText('👩‍💻', all)).toBe('👩‍💻')
  })

  it('only applies the selected options', () => {
    expect(cleanText('a​ “', { removeInvisible: false, normalizeSpaces: true, asciiPunctuation: false })).toBe('a​ “')
  })
})
