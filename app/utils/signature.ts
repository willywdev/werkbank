/** Pixel helpers for signatures: RGBA data as canvas getImageData returns it. */

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

/** Smallest rectangle that contains every pixel with some opacity, plus padding. */
export function alphaBounds(rgba: Uint8ClampedArray, width: number, height: number, padding = 0): Bounds | undefined {
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3]! > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return undefined
  const x = Math.max(0, minX - padding)
  const y = Math.max(0, minY - padding)
  return { x, y, width: Math.min(width, maxX + padding + 1) - x, height: Math.min(height, maxY + padding + 1) - y }
}

/**
 * Makes the paper of a photographed or scanned signature transparent: light
 * pixels become fully transparent, dark ink stays, and the band in between
 * fades so the edges of the strokes stay smooth. Works in place.
 */
export function paperToAlpha(rgba: Uint8ClampedArray, light = 200, dark = 120): void {
  for (let i = 0; i < rgba.length; i += 4) {
    const luma = 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!
    const ink = luma >= light ? 0 : luma <= dark ? 1 : (light - luma) / (light - dark)
    rgba[i + 3] = Math.round(rgba[i + 3]! * ink)
  }
}
