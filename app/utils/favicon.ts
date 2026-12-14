/**
 * Favicon helpers. The ICO file holds PNG images directly (allowed since
 * Windows Vista and supported by all current browsers), so no BMP encoding
 * is needed.
 */

export const ICO_SIZES = [16, 32, 48] as const

export interface PngImage {
  size: number
  data: Uint8Array
}

export function createIco(images: PngImage[]): Uint8Array<ArrayBuffer> {
  if (!images.length) throw new RangeError('An ICO file needs at least one image.')
  const headerSize = 6 + 16 * images.length
  const total = headerSize + images.reduce((sum, image) => sum + image.data.length, 0)
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  view.setUint16(0, 0, true) // reserved
  view.setUint16(2, 1, true) // type: icon
  view.setUint16(4, images.length, true)
  let offset = headerSize
  images.forEach((image, i) => {
    if (image.size < 1 || image.size > 256) throw new RangeError('ICO images have to be between 1 and 256 pixels.')
    const entry = 6 + 16 * i
    // 0 means 256 in the one-byte width and height fields.
    view.setUint8(entry, image.size === 256 ? 0 : image.size)
    view.setUint8(entry + 1, image.size === 256 ? 0 : image.size)
    view.setUint8(entry + 2, 0) // palette size
    view.setUint8(entry + 3, 0) // reserved
    view.setUint16(entry + 4, 1, true) // color planes
    view.setUint16(entry + 6, 32, true) // bits per pixel
    view.setUint32(entry + 8, image.data.length, true)
    view.setUint32(entry + 12, offset, true)
    out.set(image.data, offset)
    offset += image.data.length
  })
  return out
}

export const PNG_ICONS = [
  { name: 'favicon-16x16.png', size: 16 },
  { name: 'favicon-32x32.png', size: 32 },
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 }
] as const

export function htmlSnippet(): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">'
  ].join('\n')
}

export function webManifest(name: string, themeColor: string): string {
  return JSON.stringify({
    name,
    short_name: name,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    theme_color: themeColor,
    background_color: themeColor,
    display: 'standalone'
  }, null, 2)
}
