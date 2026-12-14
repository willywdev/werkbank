/**
 * Minifies SQL: removes comments and collapses whitespace outside of string
 * literals and quoted identifiers. Formatting uses the sql-formatter library.
 */

export function minifySql(sql: string): string {
  let out = ''
  let i = 0
  let pendingSpace = false
  const push = (text: string) => {
    if (pendingSpace && out && !/[\s(,]$/.test(out) && !/^[),;]/.test(text)) out += ' '
    pendingSpace = false
    out += text
  }
  while (i < sql.length) {
    const char = sql[i]!
    const next = sql[i + 1]
    if (char === '-' && next === '-') {
      const end = sql.indexOf('\n', i)
      i = end === -1 ? sql.length : end
      pendingSpace = true
    } else if (char === '/' && next === '*') {
      const end = sql.indexOf('*/', i + 2)
      i = end === -1 ? sql.length : end + 2
      pendingSpace = true
    } else if (char === '\'' || char === '"' || char === '`' || char === '[') {
      const close = char === '[' ? ']' : char
      let j = i + 1
      while (j < sql.length) {
        if (sql[j] === close) {
          // A doubled quote is an escaped quote inside the literal.
          if (sql[j + 1] === close && close !== ']') {
            j += 2
            continue
          }
          break
        }
        if (sql[j] === '\\' && char === '\'') j++
        j++
      }
      push(sql.slice(i, j + 1))
      i = j + 1
    } else if (/\s/.test(char)) {
      pendingSpace = true
      i++
    } else {
      push(char)
      i++
    }
  }
  return out.trim()
}
