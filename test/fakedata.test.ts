import { describe, expect, it } from 'vitest'
import { formatRecords, generateRecords, ibanCheckDigits, isValidIban, type Field } from '../app/utils/fakedata'

const fields: Field[] = [
  { name: 'id', type: 'id' },
  { name: 'name', type: 'fullName' },
  { name: 'email', type: 'email' },
  { name: 'iban', type: 'iban' },
  { name: 'born', type: 'birthDate' }
]

describe('generateRecords', () => {
  it('creates the requested rows with plausible values', () => {
    const rows = generateRecords(fields, 20, 'de')
    expect(rows).toHaveLength(20)
    expect(rows[19]!.id).toBe(20)
    for (const row of rows) {
      expect(row.email).toMatch(/^[a-z]+\.[a-z]+\d*@example\.(com|org|net)$/)
      expect(isValidIban(String(row.iban))).toBe(true)
      expect(row.born).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})

describe('IBAN', () => {
  it('computes check digits like the standard example', () => {
    expect(ibanCheckDigits('DE', '370400440532013000')).toBe('89')
    expect(isValidIban('DE89 3704 0044 0532 0130 00')).toBe(true)
    expect(isValidIban('DE88 3704 0044 0532 0130 00')).toBe(false)
  })
})

describe('formatRecords', () => {
  const rows = [{ id: 1, name: 'O\'Brien', ok: true }]
  const f: Field[] = [{ name: 'id', type: 'id' }, { name: 'name', type: 'lastName' }, { name: 'ok', type: 'boolean' }]

  it('writes SQL with escaped strings', () => {
    expect(formatRecords(rows, f, 'sql', 'users')).toBe('INSERT INTO users (id, name, ok) VALUES\n  (1, \'O\'\'Brien\', TRUE);')
  })

  it('writes CSV with a header row', () => {
    expect(formatRecords(rows, f, 'csv').split(/\r?\n/)[0]).toBe('id,name,ok')
  })
})
