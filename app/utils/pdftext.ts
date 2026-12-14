/**
 * Text extraction with pdf.js. The parser runs in a module worker served
 * from this site; fonts are not loaded and no WebAssembly is used, because
 * only the text is needed.
 */

export interface PageText {
  page: number
  text: string
}

interface TextItem {
  str: string
  hasEOL?: boolean
}

export async function extractPdfText(data: Uint8Array, onPage?: (done: number, total: number) => void): Promise<PageText[]> {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' })
  }
  // pdf.js takes ownership of the buffer, so it gets a copy.
  const task = pdfjs.getDocument({ data: data.slice(), useWasm: false, disableFontFace: true, enableXfa: false })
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
