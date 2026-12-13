import { describe, expect, it } from 'vitest'
import { convertData, guessFormat, objectsToTable, parseData, tableToObjects, uniqueHeaders } from '../app/utils/dataformat'

const people = [
  { name: 'Ada', age: 36, active: true, address: { city: 'London', zip: 'N1' }, tags: ['math', 'code'] },
  { name: 'Grace', age: 85, active: false, address: { city: 'New York' }, email: null }
]

describe('JSON → CSV', () => {
  it('flattens nested objects, collects all columns and keeps arrays as JSON', () => {
    expect(objectsToTable(people)).toEqual([
      ['name', 'age', 'active', 'address.city', 'address.zip', 'tags', 'email'],
      ['Ada', '36', 'true', 'London', 'N1', '["math","code"]', ''],
      ['Grace', '85', 'false', 'New York', '', '', '']
    ])
  })

  it('accepts a single object and arrays of arrays', () => {
    expect(objectsToTable({ a: 1 })).toEqual([['a'], ['1']])
    expect(objectsToTable([[1, 'x'], [2, null]])).toEqual([['1', 'x'], ['2', '']])
    expect(() => objectsToTable([1, 2])).toThrow(/list of objects/)
    expect(objectsToTable([])).toEqual([])
  })

  it('writes CSV and TSV', () => {
    expect(convertData('[{"a":"x,y","b":1}]', 'json', 'csv')).toBe('a,b\r\n"x,y",1')
    expect(convertData('[{"a":"x,y","b":1}]', 'json', 'tsv')).toBe('a\tb\r\nx,y\t1')
    expect(convertData('[{"a":1}]', 'json', 'csv', { csvOutputDelimiter: ';' })).toBe('a\r\n1')
  })
})

describe('CSV → objects', () => {
  it('uses the header row and makes header names unique', () => {
    expect(uniqueHeaders(['id', '', 'id', ' name '])).toEqual(['id', 'column_2', 'id_2', 'name'])
    expect(tableToObjects([['a', 'b'], ['1', '2'], ['3']])).toEqual([{ a: '1', b: '2' }, { a: '3', b: '' }])
    expect(() => tableToObjects([['a'], ['1', '2']])).toThrow(/Row 2 has 2 values/)
  })

  it('infers types only for canonical values', () => {
    const rows = [['n', 'f', 'b', 'zip', 'exp', 'big', 'empty'], ['42', '-1.5', 'true', '007', '1e3', '9007199254740993', '']]
    expect(tableToObjects(rows, { inferTypes: true })).toEqual([
      { n: 42, f: -1.5, b: true, zip: '007', exp: '1e3', big: '9007199254740993', empty: null }
    ])
  })

  it('nests dotted columns on request', () => {
    expect(tableToObjects([['name', 'address.city', 'address.zip', '.odd'], ['Ada', 'London', 'N1', 'x']], { nestKeys: true }))
      .toEqual([{ 'name': 'Ada', 'address': { city: 'London', zip: 'N1' }, '.odd': 'x' }])
  })

  it('detects the delimiter automatically', () => {
    expect(parseData('a;b\n1;2', 'csv')).toEqual([{ a: '1', b: '2' }])
    expect(parseData('a,b\n"1;5",2', 'csv', { csvDelimiter: ',' })).toEqual([{ a: '1;5', b: '2' }])
  })
})

describe('round trips', () => {
  it('JSON → CSV → JSON keeps nested data with type inference', () => {
    const csv = convertData(JSON.stringify(people), 'json', 'csv')
    const back = parseData(csv, 'csv', { inferTypes: true, nestKeys: true }) as Record<string, unknown>[]
    expect(back[0]).toMatchObject({ name: 'Ada', age: 36, active: true, address: { city: 'London', zip: 'N1' } })
    expect(back[1]).toMatchObject({ name: 'Grace', age: 85, active: false, address: { city: 'New York', zip: null } })
  })

  it('JSON ↔ YAML', () => {
    const yaml = convertData(JSON.stringify(people), 'json', 'yaml')
    expect(yaml).toContain('- name: Ada\n  age: 36')
    expect(yaml).toContain('    city: London')
    expect(parseData(yaml, 'yaml')).toEqual(people)
    expect(convertData('a: 1\nb: [x, y]\n', 'yaml', 'json', { indent: 0 })).toBe('{"a":1,"b":["x","y"]}')
  })
})

describe('errors and limits', () => {
  it('reports invalid input', () => {
    expect(() => parseData('{"a":', 'json')).toThrow(/Invalid JSON/)
    expect(() => parseData('a: 1\na: 2', 'yaml')).toThrow(/Invalid YAML/)
    expect(() => parseData('a: [1', 'yaml')).toThrow(/Invalid YAML/)
  })

  it('stops YAML alias bombs', () => {
    const bomb = ['a: &a ["x","x","x","x","x","x","x","x","x"]']
    for (let i = 1; i < 9; i++) {
      const prev = String.fromCharCode(96 + i)
      const next = String.fromCharCode(97 + i)
      bomb.push(`${next}: &${next} [${new Array(9).fill(`*${prev}`).join(',')}]`)
    }
    expect(() => parseData(bomb.join('\n'), 'yaml')).toThrow(/alias/i)
  })

  it('limits the input size', () => {
    expect(() => parseData('x'.repeat(10 * 1024 * 1024 + 1), 'json')).toThrow(/10 MB/)
  })

  it('guesses the format from the file name or content', () => {
    expect(guessFormat('data.YML', '')).toBe('yaml')
    expect(guessFormat('export.tsv', '')).toBe('tsv')
    expect(guessFormat('paste', '  [1]')).toBe('json')
    expect(guessFormat('notes.txt', 'hello')).toBeUndefined()
  })
})
