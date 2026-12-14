import { PDFDocument, degrees } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { encodeIndexedPng } from '../app/utils/pngquant'
import {
  UnsupportedCharacterError, displaySize, listFormFields, normalizeRotation, stampPdf, toPdfPoint, type Box
} from '../app/utils/pdfsign'

const box: Box = [10, 20, 110, 220] // 100 wide, 200 high

describe('toPdfPoint', () => {
  it('maps the displayed top-left and bottom-right corners for every rotation', () => {
    expect(toPdfPoint(box, 0, 0, 0)).toEqual({ x: 10, y: 220 })
    expect(toPdfPoint(box, 0, 100, 200)).toEqual({ x: 110, y: 20 })
    // Rotated 90° clockwise: the left edge is on top, the page is 200 wide and 100 high.
    expect(toPdfPoint(box, 90, 0, 0)).toEqual({ x: 10, y: 20 })
    expect(toPdfPoint(box, 90, 200, 100)).toEqual({ x: 110, y: 220 })
    expect(toPdfPoint(box, 180, 0, 0)).toEqual({ x: 110, y: 20 })
    expect(toPdfPoint(box, 270, 0, 0)).toEqual({ x: 110, y: 220 })
    expect(toPdfPoint(box, 270, 200, 100)).toEqual({ x: 10, y: 20 })
  })

  it('swaps width and height for sideways pages', () => {
    expect(displaySize(box, 0)).toEqual({ width: 100, height: 200 })
    expect(displaySize(box, 270)).toEqual({ width: 200, height: 100 })
  })

  it('normalises any multiple of 90°', () => {
    expect(normalizeRotation(-90)).toBe(270)
    expect(normalizeRotation(450)).toBe(90)
  })
})

async function formPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([300, 400])
  doc.addPage([300, 400]).setRotation(degrees(90))
  const form = doc.getForm()
  form.createTextField('name').addToPage(page, { x: 20, y: 300, width: 200, height: 20 })
  form.createCheckBox('agree').addToPage(page, { x: 20, y: 250, width: 15, height: 15 })
  const choice = form.createDropdown('size')
  choice.addOptions(['S', 'M', 'L'])
  choice.addToPage(page, { x: 20, y: 200, width: 80, height: 20 })
  return doc.save()
}

describe('stampPdf', () => {
  it('fills form fields and keeps them editable', async () => {
    const out = await stampPdf(await formPdf(), [], { fields: { name: 'Jörg Müller', agree: true, size: 'M' } })
    const fields = await listFormFields(await PDFDocument.load(out))
    expect(fields.map(f => [f.name, f.kind, f.value])).toEqual([
      ['name', 'text', 'Jörg Müller'],
      ['agree', 'checkbox', true],
      ['size', 'dropdown', 'M']
    ])
  })

  it('flattens the form on request', async () => {
    const out = await stampPdf(await formPdf(), [], { fields: { name: 'A' }, flatten: true })
    expect((await PDFDocument.load(out)).getForm().getFields()).toHaveLength(0)
  })

  it('draws text, marks and images on normal and rotated pages', async () => {
    const png = await encodeIndexedPng(new Uint8Array(16), [[255, 255, 255]], 4, 4)
    const out = await stampPdf(await formPdf(), [
      { kind: 'text', page: 0, x: 20, y: 30, size: 12, text: 'Berlin, 14.12.2026\nsecond line' },
      { kind: 'mark', page: 0, x: 50, y: 50, size: 14, mark: 'check' },
      { kind: 'image', page: 1, x: 10, y: 10, width: 80, height: 20, png }
    ])
    const doc = await PDFDocument.load(out)
    expect(doc.getPageCount()).toBe(2)
    expect(out.length).toBeGreaterThan((await formPdf()).length)
  })

  it('rejects characters the standard font cannot write', async () => {
    await expect(stampPdf(await formPdf(), [{ kind: 'text', page: 0, x: 0, y: 0, size: 12, text: 'ok 😀' }]))
      .rejects.toBeInstanceOf(UnsupportedCharacterError)
  })

  it('rejects pages that do not exist', async () => {
    await expect(stampPdf(await formPdf(), [{ kind: 'mark', page: 5, x: 0, y: 0, size: 12, mark: 'cross' }]))
      .rejects.toThrow('Page 6 does not exist.')
  })
})
