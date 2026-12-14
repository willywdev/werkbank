import { stringifyCsv } from './csv'
import { uuidV4 } from './ids'
import { cryptoRandom, randomInt, type RandomSource } from './random'

/**
 * Made-up test data: names, addresses, e-mail addresses and IBANs with a valid
 * check sum. All values are invented; e-mail addresses use the reserved
 * example domains, so nothing can reach a real person.
 */

export type FieldType
  = | 'id' | 'uuid' | 'firstName' | 'lastName' | 'fullName' | 'email' | 'username' | 'phone'
    | 'street' | 'postalCode' | 'city' | 'country' | 'company' | 'iban' | 'birthDate' | 'number' | 'boolean'

export type Locale = 'de' | 'en'

export const FIELD_TYPES: { id: FieldType, label: string }[] = [
  { id: 'id', label: 'Sequential ID' },
  { id: 'uuid', label: 'UUID' },
  { id: 'firstName', label: 'First name' },
  { id: 'lastName', label: 'Last name' },
  { id: 'fullName', label: 'Full name' },
  { id: 'email', label: 'E-mail' },
  { id: 'username', label: 'Username' },
  { id: 'phone', label: 'Phone' },
  { id: 'street', label: 'Street' },
  { id: 'postalCode', label: 'Postal code' },
  { id: 'city', label: 'City' },
  { id: 'country', label: 'Country' },
  { id: 'company', label: 'Company' },
  { id: 'iban', label: 'IBAN' },
  { id: 'birthDate', label: 'Birth date' },
  { id: 'number', label: 'Number (0–1000)' },
  { id: 'boolean', label: 'Boolean' }
]

const DATA = {
  de: {
    first: ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hannah', 'Jonas', 'Julia', 'Karl', 'Lena', 'Leon', 'Marie', 'Max', 'Mia', 'Noah', 'Paul', 'Sophie', 'Tim', 'Lara', 'Finn', 'Ida', 'Elias'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Neumann', 'Schwarz', 'Braun', 'Zimmermann', 'Krüger', 'Hartmann'],
    streets: ['Hauptstraße', 'Schulstraße', 'Gartenweg', 'Bahnhofstraße', 'Lindenallee', 'Dorfstraße', 'Bergstraße', 'Kirchweg', 'Am Markt', 'Rosenweg', 'Waldstraße', 'Mühlenweg'],
    cities: ['Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt am Main', 'Stuttgart', 'Leipzig', 'Dresden', 'Hannover', 'Nürnberg', 'Bremen', 'Freiburg'],
    country: 'Deutschland',
    companies: ['Muster GmbH', 'Beispiel AG', 'Nordlicht KG', 'Werkstatt & Co. GmbH', 'Alpenblick GmbH', 'Rheinwerk AG', 'Fuchs Logistik GmbH', 'Sonnenfeld eG']
  },
  en: {
    first: ['Alice', 'Bob', 'Charlotte', 'Daniel', 'Emily', 'Frank', 'Grace', 'Henry', 'Isabel', 'Jack', 'Kate', 'Liam', 'Mason', 'Nora', 'Oliver', 'Olivia', 'Peter', 'Ruby', 'Samuel', 'Zoe', 'Ethan', 'Lily', 'James', 'Chloe'],
    last: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Miller', 'Davis', 'Wilson', 'Taylor', 'Clark', 'Lewis', 'Walker', 'Hall', 'Young', 'King', 'Wright', 'Scott', 'Green', 'Baker', 'Adams'],
    streets: ['Main Street', 'Oak Avenue', 'Maple Drive', 'Park Road', 'Church Lane', 'High Street', 'Cedar Court', 'Elm Street', 'Lake View', 'Mill Road', 'Hillside Avenue', 'River Walk'],
    cities: ['Springfield', 'Riverton', 'Fairview', 'Lakewood', 'Greenville', 'Bristol', 'Franklin', 'Clinton', 'Madison', 'Georgetown', 'Ashford', 'Milton'],
    country: 'United States',
    companies: ['Example Inc.', 'Acme Corp.', 'Northwind Ltd.', 'Bluebird LLC', 'Summit Group', 'Riverside Partners', 'Brightline Co.', 'Oakwood Systems']
  }
}

/** Reserved for documentation (RFC 2606), so these addresses never reach anyone. */
const EMAIL_DOMAINS = ['example.com', 'example.org', 'example.net']

function pick<T>(items: readonly T[], random: RandomSource): T {
  return items[randomInt(items.length, random)]!
}

function digits(count: number, random: RandomSource): string {
  let out = ''
  for (let i = 0; i < count; i++) out += randomInt(10, random)
  return out
}

function ascii(text: string): string {
  return text.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[^a-z0-9]/g, '')
}

/** ISO 13616 check digits (mod 97) for a country code and BBAN. */
export function ibanCheckDigits(country: string, bban: string): string {
  const rearranged = `${bban}${country}00`.toUpperCase()
  const numeric = rearranged.replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55))
  let remainder = 0
  for (const char of numeric) remainder = (remainder * 10 + Number(char)) % 97
  return String(98 - remainder).padStart(2, '0')
}

export function isValidIban(iban: string): boolean {
  const compact = iban.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(compact)) return false
  return ibanCheckDigits(compact.slice(0, 2), compact.slice(4)) === compact.slice(2, 4)
}

export interface Field {
  name: string
  type: FieldType
}

export type FakeRecord = Record<string, string | number | boolean>

export function generateRecords(fields: Field[], count: number, locale: Locale, random: RandomSource = cryptoRandom): FakeRecord[] {
  const data = DATA[locale]
  const records: FakeRecord[] = []
  for (let n = 0; n < count; n++) {
    // One person per row, so name, e-mail and username belong together.
    const first = pick(data.first, random)
    const last = pick(data.last, random)
    const record: FakeRecord = {}
    for (const field of fields) {
      record[field.name] = (() => {
        switch (field.type) {
          case 'id': return n + 1
          case 'uuid': return uuidV4()
          case 'firstName': return first
          case 'lastName': return last
          case 'fullName': return `${first} ${last}`
          case 'email': return `${ascii(first)}.${ascii(last)}${randomInt(100, random)}@${pick(EMAIL_DOMAINS, random)}`
          case 'username': return `${ascii(first)}_${ascii(last).slice(0, 4)}${randomInt(1000, random)}`
          // Ranges reserved for film and fiction: 030 23125 xxx (Germany), 555-01xx (North America).
          case 'phone': return locale === 'de' ? `+49 30 23125 ${digits(3, random)}` : `+1 555 01${digits(2, random)}`
          case 'street': return `${pick(data.streets, random)} ${1 + randomInt(120, random)}`
          case 'postalCode': return locale === 'de' ? digits(5, random).replace(/^0/, '1') : digits(5, random)
          case 'city': return pick(data.cities, random)
          case 'country': return data.country
          case 'company': return pick(data.companies, random)
          case 'iban': {
            const bban = digits(18, random)
            return `DE${ibanCheckDigits('DE', bban)}${bban}`
          }
          case 'birthDate': {
            const year = 1950 + randomInt(56, random)
            const month = 1 + randomInt(12, random)
            const day = 1 + randomInt(28, random)
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          }
          case 'number': return randomInt(1001, random)
          case 'boolean': return randomInt(2, random) === 1
        }
      })()
    }
    records.push(record)
  }
  return records
}

export type FakeFormat = 'json' | 'csv' | 'sql'

function sqlLiteral(value: string | number | boolean): string {
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return `'${value.replace(/'/g, '\'\'')}'`
}

function sqlIdentifier(name: string): string {
  return /^[a-z_]\w*$/i.test(name) ? name : `"${name.replace(/"/g, '""')}"`
}

export function formatRecords(records: FakeRecord[], fields: Field[], format: FakeFormat, table = 'people'): string {
  if (format === 'json') return JSON.stringify(records, null, 2)
  if (format === 'csv') return stringifyCsv([fields.map(f => f.name), ...records.map(r => fields.map(f => String(r[f.name])))])
  if (!records.length) return ''
  const columns = fields.map(f => sqlIdentifier(f.name)).join(', ')
  const rows = records.map(r => `  (${fields.map(f => sqlLiteral(r[f.name]!)).join(', ')})`)
  return `INSERT INTO ${sqlIdentifier(table)} (${columns}) VALUES\n${rows.join(',\n')};`
}
