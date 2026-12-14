/** Text extraction with pdf.js. No WebAssembly is used, because only the text is needed. */

export interface PageText {
  page: number
  text: string
}

interface TextItem {
  str: string
  hasEOL?: boolean
}

export async function extractPdfText(data: Uint8Array, onPage?: (done: number, total: number) => void): Promise<PageText[]> {
  const { openPdf } = await import('./pdfjs')
  const task = await openPdf(data, { render: false })
  const doc = await task.promise
  try {
    const pages: PageText[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const text = (content.items as TextItem[])
        .filter(item => 'str' in item)
        .map(item => item.str + (item.hasEOL ? '\n' : ''))
        .join('')
      pages.push({ page: n, text: text.replace(/[ \t]+\n/g, '\n').trim() })
      page.cleanup()
      onPage?.(n, doc.numPages)
    }
    return pages
  } finally {
    await task.destroy()
  }
}
