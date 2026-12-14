/**
 * Finds characters that are invisible or easy to confuse: zero-width
 * characters, bidirectional controls, Unicode tag characters (which can hide
 * a whole message, a known prompt injection trick), unusual spaces and
 * control characters. Typographic quotes and dashes are reported separately
 * because they are visible, but often unwanted in code and prompts.
 */

export type CharKind = 'zero-width' | 'bidi' | 'tag' | 'variation' | 'space' | 'control' | 'typography'

export interface FoundChar {
  /** UTF-16 index in the input. */
  index: number
  char: string
  codePoint: number
  name: string
  kind: CharKind
}

const NAMES: Record<number, string> = {
  0x00A0: 'No-break space',
  0x00AD: 'Soft hyphen',
  0x034F: 'Combining grapheme joiner',
  0x061C: 'Arabic letter mark',
  0x115F: 'Hangul choseong filler',
  0x1160: 'Hangul jungseong filler',
  0x180E: 'Mongolian vowel separator',
  0x200B: 'Zero width space',
  0x200C: 'Zero width non-joiner',
  0x200D: 'Zero width joiner',
  0x200E: 'Left-to-right mark',
  0x200F: 'Right-to-left mark',
  0x2028: 'Line separator',
  0x2029: 'Paragraph separator',
  0x202A: 'Left-to-right embedding',
  0x202B: 'Right-to-left embedding',
  0x202C: 'Pop directional formatting',
  0x202D: 'Left-to-right override',
  0x202E: 'Right-to-left override',
  0x202F: 'Narrow no-break space',
  0x205F: 'Medium mathematical space',
  0x2060: 'Word joiner',
  0x2061: 'Function application',
  0x2062: 'Invisible times',
  0x2063: 'Invisible separator',
  0x2064: 'Invisible plus',
  0x2066: 'Left-to-right isolate',
  0x2067: 'Right-to-left isolate',
  0x2068: 'First strong isolate',
  0x2069: 'Pop directional isolate',
  0x3000: 'Ideographic space',
  0x3164: 'Hangul filler',
  0xFEFF: 'Zero width no-break space (BOM)',
  0xFFA0: 'Halfwidth Hangul filler',
  0x2018: 'Left single quotation mark',
  0x2019: 'Right single quotation mark',
  0x201A: 'Single low-9 quotation mark',
  0x201B: 'Single high-reversed-9 quotation mark',
  0x201C: 'Left double quotation mark',
  0x201D: 'Right double quotation mark',
  0x201E: 'Double low-9 quotation mark',
  0x201F: 'Double high-reversed-9 quotation mark',
  0x00AB: 'Left-pointing double angle quotation mark',
  0x00BB: 'Right-pointing double angle quotation mark',
  0x2039: 'Single left-pointing angle quotation mark',
  0x203A: 'Single right-pointing angle quotation mark',
  0x2010: 'Hyphen',
  0x2011: 'Non-breaking hyphen',
  0x2012: 'Figure dash',
  0x2013: 'En dash',
  0x2014: 'Em dash',
  0x2015: 'Horizontal bar',
  0x2212: 'Minus sign',
  0x2026: 'Horizontal ellipsis'
}

/** Plain ASCII replacement for typographic characters. */
const TYPOGRAPHY: Record<number, string> = {
  0x2018: '\'', 0x2019: '\'', 0x201A: '\'', 0x201B: '\'', 0x2039: '\'', 0x203A: '\'',
  0x201C: '"', 0x201D: '"', 0x201E: '"', 0x201F: '"', 0x00AB: '"', 0x00BB: '"',
  0x2010: '-', 0x2011: '-', 0x2012: '-', 0x2013: '-', 0x2014: '-', 0x2015: '-', 0x2212: '-',
  0x2026: '...'
}

function hex(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`
}

export function classify(codePoint: number): CharKind | undefined {
  if (codePoint >= 0xE0000 && codePoint <= 0xE007F) return 'tag'
  if ((codePoint >= 0xFE00 && codePoint <= 0xFE0E) || (codePoint >= 0xE0100 && codePoint <= 0xE01EF)) return 'variation'
  if ([0x200E, 0x200F, 0x061C].includes(codePoint) || (codePoint >= 0x202A && codePoint <= 0x202E) || (codePoint >= 0x2066 && codePoint <= 0x2069)) return 'bidi'
  if ([0x200B, 0x200C, 0x200D, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0xFEFF, 0x00AD, 0x034F, 0x180E, 0x115F, 0x1160, 0x3164, 0xFFA0].includes(codePoint)) return 'zero-width'
  if (codePoint === 0x00A0 || (codePoint >= 0x2000 && codePoint <= 0x200A) || [0x202F, 0x205F, 0x3000, 0x2028, 0x2029].includes(codePoint)) return 'space'
  if ((codePoint < 0x20 && codePoint !== 0x09 && codePoint !== 0x0A && codePoint !== 0x0D) || (codePoint >= 0x7F && codePoint <= 0x9F)) return 'control'
  if (codePoint in TYPOGRAPHY) return 'typography'
  return undefined
}

export function charName(codePoint: number): string {
  if (NAMES[codePoint]) return NAMES[codePoint]
  if (codePoint >= 0xE0020 && codePoint <= 0xE007E) return `Tag ${JSON.stringify(String.fromCharCode(codePoint - 0xE0000))}`
  if (codePoint >= 0xE0000 && codePoint <= 0xE007F) return 'Tag character'
  if (codePoint >= 0xFE00 && codePoint <= 0xFE0F) return `Variation selector-${codePoint - 0xFE00 + 1}`
  if (codePoint >= 0xE0100 && codePoint <= 0xE01EF) return `Variation selector-${codePoint - 0xE0100 + 17}`
  if (codePoint >= 0x2000 && codePoint <= 0x200A) return 'Typographic space'
  return `Control character ${hex(codePoint)}`
}

export function formatCodePoint(codePoint: number): string {
  return hex(codePoint)
}

/** Joiners inside emoji sequences (👩‍💻) are wanted and not reported. */
function isEmojiJoiner(codePoint: number, before: string): boolean {
  return codePoint === 0x200D && /\p{Extended_Pictographic}/u.test(before)
}

export function findSuspicious(text: string): FoundChar[] {
  const found: FoundChar[] = []
  let index = 0
  let previous = ''
  for (const char of text) {
    const codePoint = char.codePointAt(0)!
    const kind = isEmojiJoiner(codePoint, previous) ? undefined : classify(codePoint)
    previous = char
    if (kind) found.push({ index, char, codePoint, name: charName(codePoint), kind })
    index += char.length
  }
  return found
}

/** Text hidden in Unicode tag characters (U+E0020–U+E007E map to ASCII). */
export function decodeTagText(text: string): string {
  let hidden = ''
  for (const char of text) {
    const codePoint = char.codePointAt(0)!
    if (codePoint >= 0xE0020 && codePoint <= 0xE007E) hidden += String.fromCharCode(codePoint - 0xE0000)
  }
  return hidden
}

export interface CleanOptions {
  /** Remove zero-width, bidi, tag, variation and control characters. */
  removeInvisible: boolean
  /** Replace unusual spaces with a normal space. */
  normalizeSpaces: boolean
  /** Replace typographic quotes, dashes and ellipses with ASCII. */
  asciiPunctuation: boolean
}

export function cleanText(text: string, options: CleanOptions): string {
  let out = ''
  for (const char of text) {
    const codePoint = char.codePointAt(0)!
    const kind = classify(codePoint)
    if (!kind) {
      out += char
    } else if (kind === 'space') {
      out += options.normalizeSpaces ? (codePoint === 0x2028 || codePoint === 0x2029 ? '\n' : ' ') : char
    } else if (kind === 'typography') {
      out += options.asciiPunctuation ? TYPOGRAPHY[codePoint] : char
    } else if (!options.removeInvisible) {
      out += char
    } else if (isEmojiJoiner(codePoint, out.slice(-2))) {
      out += char
    }
  }
  return out
}
