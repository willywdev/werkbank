import type { PDFDocument, PDFFont, PDFPage } from 'pdf-lib'

/**
 * Places text, check marks and signature images on PDF pages and fills form
 * fields. Positions come from the page as it is shown on screen: in points,
 * measured from the top-left corner of the visible (cropped, rotated) page.
 */

/** Crop box of a page: [left, bottom, right, top] in PDF points. */
export type Box = [number, number, number, number]
export type Rotation = 0 | 90 | 180 | 270

export function normalizeRotation(angle: number): Rotation {
  return ((((Math.round(angle / 90) * 90) % 360) + 360) % 360) as Rotation
}

/** Size of the page as it is displayed, after its /Rotate is applied. */
export function displaySize(box: Box, rotation: Rotation): { width: number, height: number } {
  const width = box[2] - box[0]
  const height = box[3] - box[1]
  return rotation === 90 || rotation === 270 ? { width: height, height: width } : { width, height }
}

/** Converts a point on the displayed page (top-left origin, y down) to PDF user space. */
export function toPdfPoint(box: Box, rotation: Rotation, u: number, v: number): { x: number, y: number } {
  const [x0, y0, x1, y1] = box
  switch (rotation) {
    case 0: return { x: x0 + u, y: y1 - v }
    case 90: return { x: x0 + v, y: y0 + u }
    case 180: return { x: x1 - u, y: y0 + v }
    case 270: return { x: x1 - v, y: y1 - u }
  }
}

/** Line height of placed text, relative to the font size. The editor uses the same value. */
export const LINE_HEIGHT = 1.2
/** Distance from the top of a line box to the baseline, relative to the font size (Helvetica). */
export const BASELINE = 0.94

export type Stamp
  = | { kind: 'text', page: number, x: number, y: number, size: number, text: string }
    | { kind: 'mark', page: number, x: number, y: number, size: number, mark: 'check' | 'cross' }
    | { kind: 'image', page: number, x: number, y: number, width: number, height: number, png: Uint8Array }

/** ZapfDingbats characters for ✔ and ✘. */
const MARKS = { check: '✔', cross: '✘' } as const

export type FieldKind = 'text' | 'checkbox' | 'dropdown' | 'radio' | 'list'

export interface FormField {
  name: string
  kind: FieldKind
  value: string | boolean
  options: string[]
  multiline: boolean
  readOnly: boolean
}

export class UnsupportedCharacterError extends Error {
  constructor(character: string) {
    super(`“${character}” cannot be written with the built-in PDF font. Letters of Western European languages work; emoji and most other scripts do not.`)
    this.name = 'UnsupportedCharacterError'
  }
}

/** Throws a readable error for the first character the font cannot encode. */
export function assertEncodable(font: PDFFont, text: string): void {
  for (const character of text.replace(/\r?\n/g, '')) {
    try {
      font.encodeText(character)
    } catch {
      throw new UnsupportedCharacterError(character)
    }
  }
}

export async function loadPdfDocument(data: Uint8Array): Promise<PDFDocument> {
  const { PDFDocument } = await import('pdf-lib')
  try {
    return await PDFDocument.load(data)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (/encrypt/i.test(message)) throw new Error('The PDF is password protected. Remove the protection first.', { cause: e })
    throw new Error(`The PDF could not be read: ${message}`, { cause: e })
  }
}

export async function listFormFields(doc: PDFDocument): Promise<FormField[]> {
  const { PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } = await import('pdf-lib')
  const fields: FormField[] = []
  for (const field of doc.getForm().getFields()) {
    const base = { name: field.getName(), readOnly: field.isReadOnly(), options: [] as string[], multiline: false }
    if (field instanceof PDFTextField) fields.push({ ...base, kind: 'text', value: field.getText() ?? '', multiline: field.isMultiline() })
    else if (field instanceof PDFCheckBox) fields.push({ ...base, kind: 'checkbox', value: field.isChecked() })
    else if (field instanceof PDFDropdown) fields.push({ ...base, kind: 'dropdown', value: field.getSelected()[0] ?? '', options: field.getOptions() })
    else if (field instanceof PDFOptionList) fields.push({ ...base, kind: 'list', value: field.getSelected()[0] ?? '', options: field.getOptions() })
    else if (field instanceof PDFRadioGroup) fields.push({ ...base, kind: 'radio', value: field.getSelected() ?? '', options: field.getOptions() })
    // Signature and button fields have no value to fill in.
  }
  return fields
}

function pageOf(doc: PDFDocument, index: number): PDFPage {
  if (!Number.isInteger(index) || index < 0 || index >= doc.getPageCount()) throw new RangeError(`Page ${index + 1} does not exist.`)
  return doc.getPage(index)
}

export interface StampOptions {
  /** Values by field name. Fields that are missing here keep their value. */
  fields?: Record<string, string | boolean>
  /** Turns the form into plain page content so it can no longer be edited. */
  flatten?: boolean
}

export async function stampPdf(data: Uint8Array, stamps: Stamp[], options: StampOptions = {}): Promise<Uint8Array> {
  const { StandardFonts, degrees, rgb, PDFCheckBox, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField } = await import('pdf-lib')
  const doc = await loadPdfDocument(data)
  const helvetica = await doc.embedFont(StandardFonts.Helvetica)
  const color = rgb(0, 0, 0)

  const form = doc.getForm()
  for (const [name, value] of Object.entries(options.fields ?? {})) {
    const field = form.getFieldMaybe(name)
    if (!field || field.isReadOnly()) continue
    if (field instanceof PDFTextField && typeof value === 'string') {
      assertEncodable(helvetica, value)
      field.setText(value)
    } else if (field instanceof PDFCheckBox && typeof value === 'boolean') {
      if (value) field.check()
      else field.uncheck()
    } else if ((field instanceof PDFDropdown || field instanceof PDFOptionList || field instanceof PDFRadioGroup) && typeof value === 'string') {
      if (value) field.select(value)
      else if (!(field instanceof PDFRadioGroup)) field.clear()
    }
  }
  if (options.fields && Object.keys(options.fields).length) form.updateFieldAppearances(helvetica)

  let zapf: PDFFont | undefined
  for (const stamp of stamps) {
    const page = pageOf(doc, stamp.page)
    const crop = page.getCropBox()
    const box: Box = [crop.x, crop.y, crop.x + crop.width, crop.y + crop.height]
    const rotation = normalizeRotation(page.getRotation().angle)
    // Content is drawn turned by the page rotation so that it appears upright on screen.
    const rotate = degrees(rotation)

    if (stamp.kind === 'image') {
      const image = await doc.embedPng(stamp.png)
      const origin = toPdfPoint(box, rotation, stamp.x, stamp.y + stamp.height)
      page.drawImage(image, { ...origin, width: stamp.width, height: stamp.height, rotate })
    } else if (stamp.kind === 'mark') {
      zapf ??= await doc.embedFont(StandardFonts.ZapfDingbats)
      const origin = toPdfPoint(box, rotation, stamp.x, stamp.y + stamp.size * BASELINE)
      page.drawText(MARKS[stamp.mark], { ...origin, size: stamp.size, font: zapf, color, rotate })
    } else {
      assertEncodable(helvetica, stamp.text)
      stamp.text.split(/\r?\n/).forEach((line, i) => {
        if (!line) return
        const origin = toPdfPoint(box, rotation, stamp.x, stamp.y + stamp.size * (BASELINE + i * LINE_HEIGHT))
        page.drawText(line, { ...origin, size: stamp.size, font: helvetica, color, rotate })
      })
    }
  }

  if (options.flatten) form.flatten()
  return doc.save()
}
