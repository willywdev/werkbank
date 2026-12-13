import { createHash } from 'node:crypto'

/**
 * Bildet die Content Security Policy für eine vorgerenderte HTML-Seite.
 *
 * GitHub Pages erlaubt keine eigenen HTTP-Header, deshalb wird die Policy
 * als <meta http-equiv> in jede Seite geschrieben. Inline-Skripte, die Nuxt
 * beim Vorrendern erzeugt (Importmap, Laufzeit-Config, Color-Mode), werden
 * per SHA-256-Hash freigegeben. So kommt script-src ohne 'unsafe-inline' aus.
 */

/** Kachelserver für die Karten auf den Geo-Seiten. */
export const TILE_ORIGIN = 'https://tile.openstreetmap.org'

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

/** Skripttypen, die der Browser nicht ausführt und die CSP nicht betrifft. */
const DATA_SCRIPT_TYPES = new Set(['application/json', 'application/ld+json', 'text/template'])

function getAttribute(attributes: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attributes)
  if (!match) {
    return undefined
  }
  return match[2] ?? match[3] ?? match[4]
}

/** Liefert den Inhalt aller ausführbaren Inline-Skripte einer HTML-Seite. */
export function extractInlineScripts(html: string): string[] {
  const scripts: string[] = []
  for (const match of html.matchAll(SCRIPT_RE)) {
    const attributes = match[1] ?? ''
    const content = match[2] ?? ''
    if (getAttribute(attributes, 'src') !== undefined) {
      continue
    }
    const type = getAttribute(attributes, 'type')?.toLowerCase()
    if (type && DATA_SCRIPT_TYPES.has(type)) {
      continue
    }
    scripts.push(content)
  }
  return scripts
}

export function sha256Source(content: string): string {
  return `'sha256-${createHash('sha256').update(content, 'utf8').digest('base64')}'`
}

export function buildPolicy(scriptHashes: string[]): string {
  const uniqueHashes = [...new Set(scriptHashes)].sort()
  const directives: Record<string, string[]> = {
    'default-src': ['\'self\''],
    'script-src': ['\'self\'', ...uniqueHashes],
    // Vue, Nuxt UI und das Icon-Modul setzen Inline-Styles und <style>-Elemente
    // zur Laufzeit. Styles können keinen Code ausführen, das Risiko ist gering.
    'style-src': ['\'self\'', '\'unsafe-inline\''],
    'img-src': ['\'self\'', 'data:', 'blob:', TILE_ORIGIN],
    'font-src': ['\'self\''],
    'connect-src': ['\'self\''],
    'worker-src': ['\'self\''],
    'manifest-src': ['\'self\''],
    'object-src': ['\'none\''],
    'frame-src': ['\'none\''],
    'base-uri': ['\'none\''],
    'form-action': ['\'self\'']
  }
  return [
    ...Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`),
    'upgrade-insecure-requests'
  ].join('; ')
}

/**
 * Fügt CSP- und Referrer-Meta-Tags direkt hinter <head> ein, damit sie
 * vor allen Skripten und Stylesheets greifen.
 */
export function injectSecurityMeta(html: string): string {
  if (/http-equiv=["']?Content-Security-Policy/i.test(html)) {
    throw new Error('Seite enthält bereits eine Content Security Policy.')
  }
  const headMatch = /<head\b[^>]*>/i.exec(html)
  if (!headMatch) {
    throw new Error('Kein <head> gefunden, CSP kann nicht eingefügt werden.')
  }
  const hashes = extractInlineScripts(html).map(sha256Source)
  const policy = buildPolicy(hashes)
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`
    + '<meta name="referrer" content="no-referrer">'
  const insertAt = headMatch.index + headMatch[0].length
  return html.slice(0, insertAt) + meta + html.slice(insertAt)
}
