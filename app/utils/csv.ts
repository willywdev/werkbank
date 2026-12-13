export type Delimiter = ',' | ';' | '\t' | '|'

export const DELIMITERS: Delimiter[] = [',', ';', '\t', '|']

export class CsvSyntaxError extends Error {
  constructor(message: string, readonly line: number) {
    super(`Line ${line}: ${message}`)
    this.name = 'CsvSyntaxError'
  }
}

/** Picks the delimiter that occurs most often outside quotes in the first line. */
export function detectDelimiter(text: string): Delimiter {
  const counts = new Map<Delimiter, number>(DELIMITERS.map(d => [d, 0]))
  let quoted = false
  for (const char of text.replace(/^\uFEFF/, '')) {
    if (char === '"') quoted = !quoted
    else if (!quoted && (char === '\n' || char === '\r')) break
    else if (!quoted && counts.has(char as Delimiter)) counts.set(char as Delimiter, counts.get(char as Delimiter)! + 1)
  }
  let best: Delimiter = ','
  for (const [delimiter, count] of counts) if (count > counts.get(best)!) best = delimiter
  return best
}

/** RFC 4180 parser: quoted fields may contain delimiters, doubled quotes and line breaks. */
export function parseCsv(input: string, delimiter: Delimiter = ','): string[][] {
  const text = input.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let line = 1
  let i = 0
  let fieldStarted = false

  const endField = () => {
    row.push(field)
    field = ''
    fieldStarted = false
  }
  const endRow = () => {
    endField()
    rows.push(row)
    row = []
  }

  while (i < text.length) {
    const char = text[i]!
    if (char === '"' && !fieldStarted && field === '') {
      const startLine = line
      i++
      for (;;) {
        if (i >= text.length) throw new CsvSyntaxError('A quoted field is not closed.', startLine)
        const c = text[i]!
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"'
            i += 2
            continue
          }
          i++
          break
        }
        if (c === '\n' || (c === '\r' && text[i + 1] !== '\n')) line++
        field += c
        i++
      }
      fieldStarted = true
      const next = text[i]
      if (next !== undefined && next !== delimiter && next !== '\n' && next !== '\r') {
        throw new CsvSyntaxError('Unexpected text after a closing quote. Quotes inside a field must be doubled ("").', line)
      }
      continue
    }
    if (char === delimiter) {
      endField()
      i++
    } else if (char === '\r' || char === '\n') {
      endRow()
      i += char === '\r' && text[i + 1] === '\n' ? 2 : 1
      line++
    } else {
      field += char
      fieldStarted = true
      i++
    }
  }
  if (field !== '' || fieldStarted || row.length > 0) endRow()
  return rows
}

export interface StringifyCsvOptions {
  delimiter?: Delimiter
  /**
   * Prefixes cells starting with =, +, -, @, tab or carriage return with an
   * apostrophe, so spreadsheet programs do not run them as formulas.
   */
  protectFormulas?: boolean
}

export function stringifyCsv(rows: string[][], options: StringifyCsvOptions = {}): string {
  const { delimiter = ',', protectFormulas = false } = options
  return rows.map(row => row.map((raw) => {
    const value = protectFormulas && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
    const needsQuotes = value.includes(delimiter) || /["\r\n]/.test(value) || /^\s|\s$/.test(value)
    return needsQuotes ? `"${value.replace(/"/g, '""')}"` : value
  }).join(delimiter)).join('\r\n')
}
