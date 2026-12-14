import { GIFEncoder, applyPalette, quantize, type Encoder, type Palette } from 'gifenc'

/**
 * Builds an animated GIF frame by frame. Two ways to encode:
 *
 * - without compression: every frame gets its own 256-colour palette, at the
 *   full size and frame rate chosen;
 * - compressed: one shared palette with fewer colours for the whole clip, and
 *   pixels that did not change since the previous frame are left transparent,
 *   so the GIF only stores what moves.
 */

export interface GifSettings {
  width: number
  height: number
  /** Colours per palette, 2–256. */
  colors: number
  /** One palette for all frames (needs `palette`) instead of one per frame. */
  sharedPalette: boolean
  /** Store only changed pixels. Only with a shared palette. */
  skipUnchanged: boolean
}

export interface GifPreset {
  id: 'original' | 'compressed'
  maxWidth: number
  fps: number
  colors: number
}

export const GIF_PRESETS: Record<GifPreset['id'], GifPreset> = {
  original: { id: 'original', maxWidth: 1920, fps: 25, colors: 256 },
  compressed: { id: 'compressed', maxWidth: 480, fps: 12, colors: 128 }
}

/** At most this many frames; beyond that GIFs get too large to be useful. */
export const MAX_FRAMES = 900

/** Palette for the whole clip from sample frames (RGBA, concatenated). */
export function sharedPalette(samples: Uint8ClampedArray, colors: number): Palette {
  return quantize(samples, colors)
}

export class GifBuilder {
  private readonly encoder: Encoder = GIFEncoder()
  private previous?: Uint8Array
  private readonly transparentIndex: number
  private readonly palette?: Palette
  private frames = 0

  constructor(private readonly settings: GifSettings, palette?: Palette) {
    if (!(settings.width > 0 && settings.height > 0)) throw new RangeError('The GIF has no size.')
    if (!(settings.colors >= 2 && settings.colors <= 256)) throw new RangeError('The number of colours must be between 2 and 256.')
    if (settings.sharedPalette) {
      if (!palette?.length) throw new Error('A shared palette is required.')
      // One extra slot marks unchanged pixels; the palette must stay within 256 entries.
      this.palette = settings.skipUnchanged ? [...palette.slice(0, 255), [0, 0, 0]] : palette
    }
    this.transparentIndex = this.palette ? this.palette.length - 1 : 0
  }

  /** Adds a frame (RGBA, width × height) shown for `delayMs`. */
  addFrame(rgba: Uint8ClampedArray, delayMs: number): void {
    const { width, height, colors, skipUnchanged } = this.settings
    if (rgba.length !== width * height * 4) throw new RangeError('The frame does not match the GIF size.')
    const delay = Math.max(20, delayMs)
    if (!this.palette) {
      const palette = quantize(rgba, colors)
      this.encoder.writeFrame(applyPalette(rgba, palette), width, height, { palette, delay })
    } else if (!skipUnchanged) {
      this.encoder.writeFrame(applyPalette(rgba, this.palette), width, height, { palette: this.palette, delay })
    } else {
      const index = applyPalette(rgba, this.palette.slice(0, -1))
      let out = index
      if (this.previous) {
        out = index.slice()
        for (let p = 0; p < out.length; p++) if (out[p] === this.previous[p]) out[p] = this.transparentIndex
      }
      // Dispose 1 keeps the previous frame, so the transparent pixels show it.
      this.encoder.writeFrame(out, width, height, { palette: this.palette, delay, transparent: this.frames > 0, transparentIndex: this.transparentIndex, dispose: 1 })
      this.previous = index
    }
    this.frames++
  }

  get frameCount(): number {
    return this.frames
  }

  finish(): Uint8Array {
    if (!this.frames) throw new Error('The GIF has no frames.')
    this.encoder.finish()
    return this.encoder.bytes()
  }
}

/** Output size: the video scaled down to `maxWidth`, never enlarged. */
export function gifSize(videoWidth: number, videoHeight: number, maxWidth: number): { width: number, height: number } {
  if (!(videoWidth > 0 && videoHeight > 0)) throw new Error('The video has no picture.')
  const factor = Math.min(1, maxWidth / videoWidth)
  return { width: Math.max(1, Math.round(videoWidth * factor)), height: Math.max(1, Math.round(videoHeight * factor)) }
}

/**
 * Times (in seconds) of the frames to capture between start and end, and how
 * long each is shown in ms. GIF delays are whole hundredths of a second, so
 * they are rounded in a way that keeps the total length right.
 */
export function framePlan(start: number, end: number, fps: number): { time: number, delay: number }[] {
  if (!(end > start && start >= 0)) throw new Error('The end must be after the start.')
  if (!(fps > 0 && fps <= 50)) throw new RangeError('The frame rate must be between 1 and 50.')
  const count = Math.max(1, Math.round((end - start) * fps))
  if (count > MAX_FRAMES) throw new Error(`That would be ${count} frames; the limit is ${MAX_FRAMES}. Choose a shorter part or a lower frame rate.`)
  const centis = (i: number) => Math.round((i / fps) * 100)
  return Array.from({ length: count }, (_, i) => ({ time: start + i / fps, delay: (centis(i + 1) - centis(i)) * 10 }))
}
