/**
 * Minimal ZIP writer (store only, no compression). Converted images are
 * already compressed, so deflate would gain almost nothing; this keeps the
 * download free of an extra dependency.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

export interface ZipEntry {
  name: string
  data: Uint8Array
  date?: Date
}

/** Without ZIP64 every size and offset has to fit into 32 bits. */
export const ZIP_MAX_BYTES = 0xffffffff - 1024 * 1024
export const ZIP_MAX_ENTRIES = 0xffff

function dosDateTime(date: Date): { time: number, date: number } {
  const year = Math.min(Math.max(date.getFullYear(), 1980), 2107)
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  }
}

/** Makes names unique and safe as paths inside the archive: “photo.png”, “photo (2).png”. */
export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((raw) => {
    const flat = raw.split(/[\\/]+/).filter(part => part !== '' && part !== '.' && part !== '..').join('_')
    const printable = [...flat].filter(char => char.charCodeAt(0) >= 0x20 && char !== '\u007f').join('')
    const name = printable.replace(/[:*?"<>|]+/g, '_').replace(/^\.+/, '_') || 'file'
    const dot = name.lastIndexOf('.')
    const base = dot > 0 ? name.slice(0, dot) : name
    const ext = dot > 0 ? name.slice(dot) : ''
    let candidate = name
    for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${base} (${i})${ext}`
    used.add(candidate.toLowerCase())
    return candidate
  })
}

export function createZip(entries: ZipEntry[]): Uint8Array<ArrayBuffer> {
  if (entries.length > ZIP_MAX_ENTRIES) throw new Error(`A ZIP file can hold at most ${ZIP_MAX_ENTRIES} files here.`)
  const encoder = new TextEncoder()
  const names = uniqueNames(entries.map(e => e.name)).map(n => encoder.encode(n))
  const total = entries.reduce((sum, e, i) => sum + e.data.length + 2 * names[i]!.length + 76, 22)
  if (total > ZIP_MAX_BYTES) throw new Error('The files are too large for one ZIP archive (4 GB).')

  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  let offset = 0
  const central: { name: Uint8Array, crc: number, size: number, offset: number, time: number, date: number }[] = []

  entries.forEach((entry, i) => {
    const name = names[i]!
    const crc = crc32(entry.data)
    const { time, date } = dosDateTime(entry.date ?? new Date())
    central.push({ name, crc, size: entry.data.length, offset, time, date })
    view.setUint32(offset, 0x04034b50, true)
    view.setUint16(offset + 4, 20, true) // version needed: 2.0
    view.setUint16(offset + 6, 0x0800, true) // file names are UTF-8
    view.setUint16(offset + 8, 0, true) // stored
    view.setUint16(offset + 10, time, true)
    view.setUint16(offset + 12, date, true)
    view.setUint32(offset + 14, crc, true)
    view.setUint32(offset + 18, entry.data.length, true)
    view.setUint32(offset + 22, entry.data.length, true)
    view.setUint16(offset + 26, name.length, true)
    view.setUint16(offset + 28, 0, true)
    out.set(name, offset + 30)
    out.set(entry.data, offset + 30 + name.length)
    offset += 30 + name.length + entry.data.length
  })

  const centralStart = offset
  for (const entry of central) {
    view.setUint32(offset, 0x02014b50, true)
    view.setUint16(offset + 4, 20, true) // made by: 2.0
    view.setUint16(offset + 6, 20, true)
    view.setUint16(offset + 8, 0x0800, true)
    view.setUint16(offset + 10, 0, true)
    view.setUint16(offset + 12, entry.time, true)
    view.setUint16(offset + 14, entry.date, true)
    view.setUint32(offset + 16, entry.crc, true)
    view.setUint32(offset + 20, entry.size, true)
    view.setUint32(offset + 24, entry.size, true)
    view.setUint16(offset + 28, entry.name.length, true)
    // extra, comment, disk number, internal and external attributes stay 0
    view.setUint32(offset + 42, entry.offset, true)
    out.set(entry.name, offset + 46)
    offset += 46 + entry.name.length
  }

  view.setUint32(offset, 0x06054b50, true)
  view.setUint16(offset + 8, central.length, true)
  view.setUint16(offset + 10, central.length, true)
  view.setUint32(offset + 12, offset - centralStart, true)
  view.setUint32(offset + 16, centralStart, true)
  offset += 22
  return out.subarray(0, offset)
}

export interface StoredZipEntry {
  name: string
  /** Byte range of the uncompressed data inside the archive. */
  start: number
  size: number
}

/**
 * Lists the files of an uncompressed ZIP without reading it into memory, so
 * entries of a large archive can be sliced straight from the Blob. Archives
 * with compressed entries or ZIP64 records are rejected.
 */
export async function listStoredZip(zip: Blob): Promise<StoredZipEntry[]> {
  const read = async (start: number, length: number) => new DataView(await zip.slice(start, start + length).arrayBuffer())
  const tailStart = Math.max(0, zip.size - 22 - 0xffff)
  const tail = await read(tailStart, zip.size - tailStart)
  let eocd = -1
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('This is not a ZIP file.')
  const count = tail.getUint16(eocd + 10, true)
  const cdSize = tail.getUint32(eocd + 12, true)
  const cdStart = tail.getUint32(eocd + 16, true)
  if (count === 0xffff || cdStart === 0xffffffff || cdStart + cdSize > zip.size) throw new Error('ZIP64 archives are not supported.')
  const cd = await read(cdStart, cdSize)
  const decoder = new TextDecoder()
  const entries: StoredZipEntry[] = []
  let p = 0
  for (let i = 0; i < count; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('The ZIP directory is damaged.')
    const method = cd.getUint16(p + 10, true)
    const compressed = cd.getUint32(p + 20, true)
    const size = cd.getUint32(p + 24, true)
    const nameLength = cd.getUint16(p + 28, true)
    const extraLength = cd.getUint16(p + 30, true)
    const commentLength = cd.getUint16(p + 32, true)
    const localOffset = cd.getUint32(p + 42, true)
    const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLength))
    p += 46 + nameLength + extraLength + commentLength
    if (name.endsWith('/')) continue
    if (method !== 0 || compressed !== size) throw new Error(`${name} is compressed; only uncompressed archives can be read here.`)
    if (size === 0xffffffff || localOffset === 0xffffffff) throw new Error('ZIP64 archives are not supported.')
    const local = await read(localOffset, 30)
    if (local.getUint32(0, true) !== 0x04034b50) throw new Error('The ZIP file is damaged.')
    const start = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true)
    if (start + size > zip.size) throw new Error('The ZIP file is incomplete.')
    entries.push({ name, start, size })
  }
  return entries
}
