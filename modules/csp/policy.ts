import { createHash } from 'node:crypto'

/**
 * Builds the Content Security Policy for a prerendered HTML page.
 *
 * GitHub Pages does not allow custom HTTP headers, so the policy is written
 * into every page as <meta http-equiv>. Inline scripts that Nuxt emits during
 * prerendering (import map, runtime config, color mode) are allowed by their
 * SHA-256 hash. This way script-src works without 'unsafe-inline'.
 */

/** Tile server for the maps on the geo pages. */
export const TILE_ORIGIN = 'https://tile.openstreetmap.org'

const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

/** Script types the browser does not execute; CSP does not apply to them. */
const DATA_SCRIPT_TYPES = new Set(['application/json', 'application/ld+json', 'text/template'])

function getAttribute(attributes: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attributes)
  if (!match) {
    return undefined
  }
  return match[2] ?? match[3] ?? match[4]
}

/** Returns the content of every executable inline script in an HTML page. */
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
    // Vue, Nuxt UI and the icon module set inline styles and <style> elements
    // at runtime. Styles cannot execute code, so the risk is low.
    'style-src': ['\'self\'', '\'unsafe-inline\''],
    'img-src': ['\'self\'', 'data:', 'blob:', TILE_ORIGIN],
    // The video tools play files the user picked through blob: URLs.
    'media-src': ['\'self\'', 'blob:'],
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
 * Inserts the CSP and referrer meta tags right after <head> so they apply
 * before any script or stylesheet.
 */
export function injectSecurityMeta(html: string): string {
  if (/http-equiv=["']?Content-Security-Policy/i.test(html)) {
    throw new Error('The page already contains a Content Security Policy.')
  }
  const headMatch = /<head\b[^>]*>/i.exec(html)
  if (!headMatch) {
    throw new Error('No <head> found, cannot insert the CSP.')
  }
  const hashes = extractInlineScripts(html).map(sha256Source)
  const policy = buildPolicy(hashes)
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`
    + '<meta name="referrer" content="no-referrer">'
  const insertAt = headMatch.index + headMatch[0].length
  return html.slice(0, insertAt) + meta + html.slice(insertAt)
}
