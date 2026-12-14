/**
 * Pre- and post-processing for the U²-Net (u2netp) segmentation model that
 * finds the main subject of a photo. The model sees a 320 × 320 copy of the
 * image and returns how likely each pixel belongs to the subject.
 */

export const MODEL_SIZE = 320

const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

/** RGBA pixels (MODEL_SIZE²) to the planar, normalised float tensor the model expects. */
export function toInputTensor(rgba: Uint8ClampedArray, size = MODEL_SIZE): Float32Array {
  const pixels = size * size
  if (rgba.length !== pixels * 4) throw new RangeError('The pixel data does not match the model size.')
  // Like the reference implementation, values are scaled by the brightest channel value first.
  let max = 1
  for (let i = 0; i < rgba.length; i++) if (i % 4 !== 3 && rgba[i]! > max) max = rgba[i]!
  const tensor = new Float32Array(3 * pixels)
  for (let p = 0; p < pixels; p++) {
    for (let c = 0; c < 3; c++) tensor[c * pixels + p] = (rgba[p * 4 + c]! / max - MEAN[c]!) / STD[c]!
  }
  return tensor
}

/** Model output to an RGBA mask: black with the (min–max normalised) subject probability as alpha. */
export function maskToRgba(prediction: Float32Array, size = MODEL_SIZE): Uint8ClampedArray {
  const pixels = size * size
  let min = Infinity
  let max = -Infinity
  for (let p = 0; p < pixels; p++) {
    const v = prediction[p]!
    if (v < min) min = v
    if (v > max) max = v
  }
  const range = max - min || 1
  const rgba = new Uint8ClampedArray(pixels * 4)
  for (let p = 0; p < pixels; p++) rgba[p * 4 + 3] = Math.round(((prediction[p]! - min) / range) * 255)
  return rgba
}

export type BgRequest = { input: Float32Array }
export type BgResponse = { mask: Float32Array } | { error: string }
