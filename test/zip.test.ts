import { describe, expect, it } from 'vitest'
import { crc32, createZip, listStoredZip, uniqueNames } from '../app/utils/zip'

const enc = new TextEncoder()

/** Reads a stored ZIP back through its central directory. */
function readZip(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  const end = zip.length - 22
  expect(view.getUint32(end, true)).toBe(0x06054b50)
  const count = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  const files: { name: string, text: string, crc: number }[] = []
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(offset, true)).toBe(0x02014b50)
    const crc = view.getUint32(offset + 16, true)
    const size = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const local = view.getUint32(offset + 42, true)
    const name = new TextDecoder().decode(zip.subarray(offset + 46, offset + 46 + nameLength))
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const dataStart = local + 30 + view.getUint16(local + 26, true)
    const data = zip.subarray(dataStart, dataStart + size)
    expect(crc32(data)).toBe(crc)
    files.push({ name, text: new TextDecoder().decode(data), crc })
    offset += 46 + nameLength
  }
  return files
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(enc.encode('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })
})

describe('uniqueNames', () => {
  it('deduplicates case-insensitively and removes path characters', () => {
    expect(uniqueNames(['a.png', 'A.png', 'a.png', 'b'])).toEqual(['a.png', 'A (2).png', 'a (3).png', 'b'])
    expect(uniqueNames(['../../etc/passwd', 'x\\y:z.txt', ''])).toEqual(['etc_passwd', 'x_y_z.txt', 'file'])
  })
})

describe('createZip', () => {
  it('writes a readable stored archive with UTF-8 names', () => {
    const zip = createZip([
      { name: 'hello.txt', data: enc.encode('Hello'), date: new Date(2024, 4, 17, 13, 37, 42) },
      { name: 'grüße.txt', data: enc.encode('Grüße 😀') },
      { name: 'hello.txt', data: new Uint8Array() }
    ])
    expect(readZip(zip).map(f => [f.name, f.text])).toEqual([
      ['hello.txt', 'Hello'],
      ['grüße.txt', 'Grüße 😀'],
      ['hello (2).txt', '']
    ])
    const view = new DataView(zip.buffer, zip.byteOffset)
    expect(view.getUint16(6, true)).toBe(0x0800)
    // 2024-05-17 13:37:42 in DOS format
    expect(view.getUint16(10, true)).toBe((13 << 11) | (37 << 5) | 21)
    expect(view.getUint16(12, true)).toBe((44 << 9) | (5 << 5) | 17)
  })

  it('creates a valid empty archive', () => {
    expect(createZip([])).toHaveLength(22)
  })
})

describe('listStoredZip', () => {
  it('finds every entry without reading the whole archive', async () => {
    const enc = new TextEncoder()
    const zip = new Blob([createZip([{ name: 'config.json', data: enc.encode('{"a":1}') }, { name: 'model.onnx', data: new Uint8Array([1, 2, 3, 4]) }])])
    const entries = await listStoredZip(zip)
    expect(entries.map(e => [e.name, e.size])).toEqual([['config.json', 7], ['model.onnx', 4]])
    expect(await zip.slice(entries[0]!.start, entries[0]!.start + entries[0]!.size).text()).toBe('{"a":1}')
    expect([...new Uint8Array(await zip.slice(entries[1]!.start, entries[1]!.start + 4).arrayBuffer())]).toEqual([1, 2, 3, 4])
  })

  it('rejects files that are not ZIP archives', async () => {
    await expect(listStoredZip(new Blob(['hello']))).rejects.toThrow('not a ZIP')
  })
})
