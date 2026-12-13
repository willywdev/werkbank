import type { ToolCategory, ToolDefinition } from './types'

/**
 * Central list of all tools. A new tool is registered here and nowhere else:
 * the home page, search, routing and prerendering all read from this list.
 */

/** Categories in the order they appear on the home page. */
export const categories: ToolCategory[] = [
  { id: 'generators', label: 'Generators', icon: 'i-lucide-sparkles', color: 'primary' },
  { id: 'encoding', label: 'Encoding & Hashing', icon: 'i-lucide-binary', color: 'secondary' },
  { id: 'development', label: 'Development', icon: 'i-lucide-code', color: 'info' },
  { id: 'text', label: 'Text', icon: 'i-lucide-type', color: 'accent' },
  { id: 'time', label: 'Date & Time', icon: 'i-lucide-calendar-clock', color: 'warning' },
  { id: 'calculators', label: 'Calculators & Converters', icon: 'i-lucide-calculator', color: 'tertiary' },
  { id: 'files', label: 'File Converters', icon: 'i-lucide-file-cog', color: 'quaternary' },
  { id: 'geo', label: 'Geo', icon: 'i-lucide-map', color: 'success' }
]

export const tools: ToolDefinition[] = [
  {
    id: 'password',
    name: 'Password Generator',
    description: 'Generate secure passwords and passphrases with cryptographic randomness.',
    category: 'generators',
    icon: 'i-lucide-key-round',
    keywords: ['passphrase', 'diceware', 'random', 'secret', 'security'],
    component: () => import('../components/tools/PasswordTool.vue')
  },
  {
    id: 'uuid',
    name: 'UUID & ULID Generator',
    description: 'Generate UUID v4, UUID v7 and ULID identifiers and inspect existing ones.',
    category: 'generators',
    icon: 'i-lucide-fingerprint',
    keywords: ['guid', 'ulid', 'identifier', 'unique id', 'rfc 9562', 'v4', 'v7'],
    component: () => import('../components/tools/IdTool.vue')
  },
  {
    id: 'hash',
    name: 'Hash Generator',
    description: 'Compute SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or files and verify checksums.',
    category: 'encoding',
    icon: 'i-lucide-hash',
    keywords: ['sha', 'sha256', 'sha512', 'checksum', 'digest', 'verify', 'web crypto'],
    component: () => import('../components/tools/HashTool.vue')
  },
  {
    id: 'base64',
    name: 'Base64 Encoder & Decoder',
    description: 'Encode and decode Base64 for text and files, including URL-safe Base64 and data URLs.',
    category: 'encoding',
    icon: 'i-lucide-file-code',
    keywords: ['base64', 'encode', 'decode', 'data url', 'base64url', 'rfc 4648'],
    component: () => import('../components/tools/Base64Tool.vue')
  },
  {
    id: 'url',
    name: 'URL Encoder & Parser',
    description: 'Percent-encode and decode text, and split URLs into their parts with a query parameter table.',
    category: 'encoding',
    icon: 'i-lucide-link',
    keywords: ['url', 'uri', 'percent encoding', 'query string', 'parameters', 'urlencode', 'urldecode'],
    component: () => import('../components/tools/UrlTool.vue')
  },
  {
    id: 'jwt',
    name: 'JWT Decoder',
    description: 'Decode the header and payload of a JSON Web Token. The signature is not verified.',
    category: 'encoding',
    icon: 'i-lucide-ticket',
    keywords: ['json web token', 'jws', 'bearer', 'claims', 'oauth', 'openid'],
    component: () => import('../components/tools/JwtTool.vue')
  },
  {
    id: 'json',
    name: 'JSON Formatter',
    description: 'Validate, pretty-print and minify JSON with precise error positions.',
    category: 'development',
    icon: 'i-lucide-braces',
    keywords: ['json', 'format', 'beautify', 'prettify', 'minify', 'validate', 'lint', 'sort keys'],
    component: () => import('../components/tools/JsonTool.vue')
  },
  {
    id: 'regex',
    name: 'Regex Tester',
    description: 'Test JavaScript regular expressions with highlighted matches and capture groups.',
    category: 'development',
    icon: 'i-lucide-regex',
    keywords: ['regex', 'regexp', 'regular expression', 'pattern', 'match', 'capture group'],
    component: () => import('../components/tools/RegexTool.vue')
  },
  {
    id: 'diff',
    name: 'Text Diff',
    description: 'Compare two texts line by line or word by word and see what was added or removed.',
    category: 'development',
    icon: 'i-lucide-git-compare',
    keywords: ['diff', 'compare', 'difference', 'changes', 'patch', 'merge'],
    component: () => import('../components/tools/DiffTool.vue')
  },
  {
    id: 'color',
    name: 'Color Converter',
    description: 'Convert colors between HEX, RGB and HSL and check text contrast against WCAG 2.2.',
    category: 'development',
    icon: 'i-lucide-palette',
    keywords: ['color', 'colour', 'hex', 'rgb', 'hsl', 'contrast', 'wcag', 'accessibility', 'a11y'],
    component: () => import('../components/tools/ColorTool.vue')
  },
  {
    id: 'cron',
    name: 'Cron Explainer',
    description: 'Translate cron expressions into plain English and list the next run times.',
    category: 'development',
    icon: 'i-lucide-timer',
    keywords: ['cron', 'crontab', 'schedule', 'job', 'scheduler', 'next run'],
    component: () => import('../components/tools/CronTool.vue')
  },
  {
    id: 'text',
    name: 'Text Tools',
    description: 'Count characters and words, change case (camelCase, snake_case, …), sort lines and remove duplicates.',
    category: 'text',
    icon: 'i-lucide-text-cursor-input',
    keywords: ['word count', 'character count', 'case', 'camelcase', 'snake_case', 'kebab-case', 'uppercase', 'lowercase', 'sort', 'duplicates', 'lines'],
    component: () => import('../components/tools/TextTool.vue')
  },
  {
    id: 'timestamp',
    name: 'Unix Timestamp Converter',
    description: 'Convert Unix timestamps in seconds, milliseconds or nanoseconds to dates in any time zone and back.',
    category: 'time',
    icon: 'i-lucide-clock',
    keywords: ['epoch', 'unix time', 'posix', 'date', 'time zone', 'iso 8601', 'utc', 'milliseconds'],
    component: () => import('../components/tools/TimestampTool.vue')
  },
  {
    id: 'date-calculator',
    name: 'Date Calculator',
    description: 'Days between two dates, add or subtract days, weeks and months, and find ISO calendar weeks.',
    category: 'time',
    icon: 'i-lucide-calendar-range',
    keywords: ['days between', 'date difference', 'add days', 'business days', 'weekdays', 'calendar week', 'iso week', 'duration'],
    component: () => import('../components/tools/DateTool.vue')
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    description: 'Convert length, weight, temperature, data sizes, area, volume, speed and time.',
    category: 'calculators',
    icon: 'i-lucide-ruler',
    keywords: ['convert', 'metric', 'imperial', 'celsius', 'fahrenheit', 'kilogram', 'pound', 'mile', 'kilometre', 'megabyte', 'mebibyte', 'gigabyte'],
    component: () => import('../components/tools/UnitTool.vue')
  },
  {
    id: 'percentage',
    name: 'Percentage & VAT Calculator',
    description: 'Percent of a value, shares, percentage change, and VAT from net to gross and back.',
    category: 'calculators',
    icon: 'i-lucide-percent',
    keywords: ['percent', 'percentage', 'vat', 'sales tax', 'net', 'gross', 'discount', 'markup', 'increase', 'decrease'],
    component: () => import('../components/tools/PercentTool.vue')
  },
  {
    id: 'qr-code',
    name: 'QR Code Generator',
    description: 'Create QR codes for text, links or Wi-Fi access and download them as PNG or SVG.',
    category: 'generators',
    icon: 'i-lucide-qr-code',
    keywords: ['qr', 'barcode', 'wifi', 'url', 'link', 'png', 'svg'],
    component: () => import('../components/tools/QrTool.vue')
  },
  {
    id: 'coordinate-picker',
    name: 'Coordinate Picker',
    description: 'Click on a map to get WGS 84 coordinates in decimal degrees and DMS, or show entered coordinates.',
    category: 'geo',
    icon: 'i-lucide-map-pin',
    keywords: ['map', 'latitude', 'longitude', 'gps', 'wgs84', 'dms', 'degrees minutes seconds', 'location', 'openstreetmap'],
    component: () => import('../components/tools/CoordinatePickerTool.vue')
  },
  {
    id: 'coordinate-transformation',
    name: 'Coordinate Transformation',
    description: 'Transform coordinates between WGS 84, Web Mercator, UTM (ETRS89) and Gauss-Krüger, one by one or as CSV.',
    category: 'geo',
    icon: 'i-lucide-arrow-left-right',
    keywords: ['epsg', 'proj4', 'crs', 'utm', 'gauss-krüger', 'gauss-kruger', 'etrs89', 'wgs84', '25832', '25833', '3857', '31467', 'dhdn', 'reproject', 'csv'],
    component: () => import('../components/tools/TransformTool.vue')
  },
  {
    id: 'image-converter',
    name: 'Image Converter',
    description: 'Convert images to PNG, JPEG or WebP, resize them and remove metadata, many at once.',
    category: 'files',
    icon: 'i-lucide-images',
    keywords: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'ico', 'avif', 'resize', 'compress', 'exif', 'batch', 'zip'],
    component: () => import('../components/tools/ImageConverterTool.vue')
  },
  {
    id: 'data-converter',
    name: 'Data Converter',
    description: 'Convert between JSON, YAML, CSV and TSV, including nested objects and spreadsheet exports.',
    category: 'files',
    icon: 'i-lucide-file-spreadsheet',
    keywords: ['json', 'yaml', 'yml', 'csv', 'tsv', 'excel', 'spreadsheet', 'table', 'convert', 'export'],
    component: () => import('../components/tools/DataConverterTool.vue')
  }
]

export function findTool(id: string): ToolDefinition | undefined {
  return tools.find(tool => tool.id === id)
}
