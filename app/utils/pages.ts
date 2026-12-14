/**
 * Parses page selections such as "1-3, 5, 8-" into 1-based page numbers.
 * An open range ("8-") runs to the last page, "-3" starts at page 1.
 */

export class PageRangeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PageRangeError'
  }
}

/** Each comma-separated group becomes its own list, in the given order. */
export function parsePageGroups(input: string, pageCount: number): number[][] {
  const groups: number[][] = []
  for (const raw of input.split(/[,;]/)) {
    const part = raw.trim()
    if (!part) continue
    const match = /^(\d*)\s*(?:-\s*(\d*))?$/.exec(part)
    if (!match || (match[1] === '' && match[2] === undefined)) throw new PageRangeError(`“${part}” is not a page or range.`)
    const isRange = part.includes('-')
    const start = match[1] ? Number(match[1]) : 1
    const end = isRange ? (match[2] ? Number(match[2]) : pageCount) : start
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      throw new PageRangeError(`“${part}” is outside the document (1–${pageCount}).`)
    }
    const group: number[] = []
    const step = start <= end ? 1 : -1
    for (let page = start; step > 0 ? page <= end : page >= end; page += step) group.push(page)
    groups.push(group)
  }
  if (!groups.length) throw new PageRangeError('Enter at least one page.')
  return groups
}

export function parsePageRange(input: string, pageCount: number): number[] {
  return parsePageGroups(input, pageCount).flat()
}

/** Name for a part of a split document, e.g. report-pages-1-3.pdf. */
export function partFilename(original: string, pages: number[]): string {
  const base = original.replace(/\.pdf$/i, '') || 'document'
  const label = pages.length === 1 ? `page-${pages[0]}` : `pages-${pages[0]}-${pages.at(-1)}`
  return `${base}-${label}.pdf`
}
