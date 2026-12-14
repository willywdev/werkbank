import { describe, expect, it } from 'vitest'
import { createIco } from '../app/utils/favicon'

describe('createIco', () => {
  it('writes the header, directory and image data', () => {
    const ico = createIco([{ size: 16, data: new Uint8Array([1, 2, 3]) }, { size: 256, data: new Uint8Array([4]) }])
    const view = new DataView(ico.buffer)
    expect(view.getUint16(2, true)).toBe(1)
    expect(view.getUint16(4, true)).toBe(2)
    expect(ico[6]).toBe(16)
    expect(ico[22]).toBe(0) // 256 is stored as 0
    expect(view.getUint32(6 + 8, true)).toBe(3)
    expect(view.getUint32(6 + 12, true)).toBe(38)
    expect([...ico.slice(38)]).toEqual([1, 2, 3, 4])
  })

  it('rejects empty input and oversized images', () => {
    expect(() => createIco([])).toThrow(RangeError)
    expect(() => createIco([{ size: 512, data: new Uint8Array() }])).toThrow(RangeError)
  })
})
