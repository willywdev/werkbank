import type { PDFDocumentLoadingTask } from 'pdfjs-dist'

/**
 * Opens a PDF with pdf.js. The parser runs in a module worker served from
 * this site, and fonts, character maps and image decoders come from /pdfjs/
 * (see modules/pdf-assets.ts), so nothing is loaded from a CDN.
 *
 * `render: false` skips fonts and WebAssembly when only the text is needed.
 */
export async function openPdf(data: Uint8Array, { render = true } = {}): Promise<PDFDocumentLoadingTask> {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' })
  }
  const base = new URL(`${useRuntimeConfig().app.baseURL}pdfjs/`, location.href).href
  // pdf.js takes ownership of the buffer, so it gets a copy.
  return pdfjs.getDocument({
    data: data.slice(),
    enableXfa: false,
    // Glyphs are drawn as paths, so no FontFace objects are needed.
    disableFontFace: true,
    useWasm: render,
    standardFontDataUrl: `${base}standard_fonts/`,
    cMapUrl: `${base}cmaps/`,
    iccUrl: `${base}iccs/`,
    wasmUrl: `${base}wasm/`
  })
}
