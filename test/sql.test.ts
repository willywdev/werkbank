import { describe, expect, it } from 'vitest'
import { minifySql } from '../app/utils/sql'

describe('minifySql', () => {
  it('collapses whitespace and removes comments', () => {
    expect(minifySql('SELECT  a,\n  b -- note\nFROM t /* x */ WHERE ( a = 1 )')).toBe('SELECT a,b FROM t WHERE (a = 1)')
  })

  it('keeps string literals and quoted identifiers unchanged', () => {
    expect(minifySql('SELECT \'a  -- b\', "x  y", \'it\'\'s\'  FROM   t')).toBe('SELECT \'a  -- b\',"x  y",\'it\'\'s\' FROM t')
  })

  it('keeps statement separators', () => {
    expect(minifySql('SELECT 1 ;\n\nSELECT 2;')).toBe('SELECT 1; SELECT 2;')
  })
})
