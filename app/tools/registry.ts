import type { ToolCategory, ToolDefinition } from './types'

/**
 * Central list of all tools. A new tool is registered here and nowhere else:
 * the home page, search, routing and prerendering all read from this list.
 */

/**
 * Categories in the order they appear on the home page. Each one has its own
 * accent color and icon so it is easy to recognise and find again.
 */
export const categories: ToolCategory[] = [
  { id: 'ai', label: 'AI & Prompts', description: 'Tokens, chunks, prompt bundles and JSON Schema', icon: 'i-pixelarticons-robot', accent: '#e879f9' },
  { id: 'generators', label: 'Generators', description: 'Passwords, IDs, QR codes, test data and favicons', icon: 'i-pixelarticons-dice', accent: '#5eead4' },
  { id: 'encoding', label: 'Encoding & Hashing', description: 'Hashes, Base64, URL encoding, JWTs and encryption', icon: 'i-pixelarticons-binary', accent: '#a78bfa' },
  { id: 'development', label: 'Development', description: 'JSON, regex, SQL, cURL, number bases and more', icon: 'i-pixelarticons-code', accent: '#60a5fa' },
  { id: 'text', label: 'Text', description: 'Counts, case conversion, line tools and Markdown', icon: 'i-pixelarticons-text-start-t', accent: '#f9a8d4' },
  { id: 'time', label: 'Date & Time', description: 'Unix timestamps, date math and time zones', icon: 'i-pixelarticons-date-time', accent: '#fbbf24' },
  { id: 'calculators', label: 'Calculators & Converters', description: 'Units, percentages and VAT', icon: 'i-pixelarticons-calculator', accent: '#fb923c' },
  { id: 'files', label: 'File Converters', description: 'Images, PDFs, GIFs, OCR, redaction and data formats', icon: 'i-pixelarticons-file-flash', accent: '#a3e635' },
  { id: 'geo', label: 'Geo', description: 'Coordinates, transformations and GPX/GeoJSON', icon: 'i-pixelarticons-map', accent: '#f87171' }
]

export const tools: ToolDefinition[] = [
  {
    id: 'token-counter',
    code: 'TOK',
    name: 'Token Counter',
    description: 'Count the tokens of a text with the GPT tokenizers, see each token and how much of a context window it fills.',
    category: 'ai',
    icon: 'i-pixelarticons-coins',
    keywords: ['tokens', 'tokenizer', 'gpt', 'llm', 'context window', 'tiktoken', 'o200k', 'cl100k', 'prompt'],
    component: () => import('../components/tools/TokenTool.vue')
  },
  {
    id: 'text-chunker',
    code: 'CHK',
    name: 'Text Chunker',
    description: 'Split long text into chunks by characters or tokens with overlap, for RAG and embeddings. Export as JSON.',
    category: 'ai',
    icon: 'i-pixelarticons-cut',
    keywords: ['chunk', 'split', 'rag', 'embedding', 'overlap', 'llm', 'vector'],
    component: () => import('../components/tools/ChunkTool.vue')
  },
  {
    id: 'files-to-prompt',
    code: 'F2P',
    name: 'Files to Prompt',
    description: 'Drop files or a folder and get one Markdown document with a file tree and code blocks to paste into an AI chat.',
    category: 'ai',
    icon: 'i-pixelarticons-files',
    keywords: ['prompt', 'context', 'codebase', 'concatenate', 'bundle', 'markdown', 'llm', 'folder'],
    component: () => import('../components/tools/FilesToPromptTool.vue')
  },
  {
    id: 'invisible-characters',
    code: 'INV',
    name: 'Invisible Characters',
    description: 'Find and remove zero-width characters, hidden Unicode tags, bidi controls, odd spaces and smart quotes.',
    category: 'ai',
    icon: 'i-pixelarticons-hidden',
    keywords: ['zero width', 'unicode', 'hidden text', 'prompt injection', 'tag characters', 'nbsp', 'smart quotes', 'clean', 'sanitize'],
    component: () => import('../components/tools/InvisibleTool.vue')
  },
  {
    id: 'json-schema',
    code: 'JSC',
    name: 'JSON Schema',
    description: 'Generate a JSON Schema from example data and validate JSON against a schema, e.g. for tool calls and structured output.',
    category: 'ai',
    icon: 'i-pixelarticons-checklist',
    keywords: ['schema', 'validate', 'validator', 'structured output', 'function calling', 'tool use', 'draft 2020-12'],
    component: () => import('../components/tools/JsonSchemaTool.vue')
  },
  {
    id: 'password',
    code: 'PWD',
    name: 'Password Generator',
    description: 'Generate secure passwords and passphrases with cryptographic randomness.',
    category: 'generators',
    icon: 'i-pixelarticons-key',
    keywords: ['passphrase', 'diceware', 'random', 'secret', 'security'],
    component: () => import('../components/tools/PasswordTool.vue')
  },
  {
    id: 'uuid',
    code: 'UID',
    name: 'UUID & ULID Generator',
    description: 'Generate UUID v4, UUID v7 and ULID identifiers and inspect existing ones.',
    category: 'generators',
    icon: 'i-pixelarticons-barcode',
    keywords: ['guid', 'ulid', 'identifier', 'unique id', 'rfc 9562', 'v4', 'v7'],
    component: () => import('../components/tools/IdTool.vue')
  },
  {
    id: 'hash',
    code: 'SHA',
    name: 'Hash Generator',
    description: 'Compute SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or files and verify checksums.',
    category: 'encoding',
    icon: 'i-pixelarticons-hash',
    keywords: ['sha', 'sha256', 'sha512', 'checksum', 'digest', 'verify', 'web crypto'],
    component: () => import('../components/tools/HashTool.vue')
  },
  {
    id: 'base64',
    code: 'B64',
    name: 'Base64 Encoder & Decoder',
    description: 'Encode and decode Base64 for text and files, including URL-safe Base64 and data URLs.',
    category: 'encoding',
    icon: 'i-pixelarticons-script',
    keywords: ['base64', 'encode', 'decode', 'data url', 'base64url', 'rfc 4648'],
    component: () => import('../components/tools/Base64Tool.vue')
  },
  {
    id: 'url',
    code: '%20',
    name: 'URL Encoder & Parser',
    description: 'Percent-encode and decode text, and split URLs into their parts with a query parameter table.',
    category: 'encoding',
    icon: 'i-pixelarticons-link',
    keywords: ['url', 'uri', 'percent encoding', 'query string', 'parameters', 'urlencode', 'urldecode'],
    component: () => import('../components/tools/UrlTool.vue')
  },
  {
    id: 'encrypt',
    code: 'AES',
    name: 'Encrypt with Password',
    description: 'Encrypt texts and files of any type with a password (AES-256-GCM) and decrypt them again. No account, no upload.',
    category: 'encoding',
    icon: 'i-pixelarticons-lock',
    keywords: ['encrypt', 'decrypt', 'password', 'aes', 'aes-256', 'gcm', 'pbkdf2', 'cipher', 'secret', 'protect', 'verschlüsseln', 'entschlüsseln', 'passwort', 'datei verschlüsseln', 'text verschlüsseln', 'geheim', 'passwortschutz'],
    component: () => import('../components/tools/EncryptTool.vue')
  },
  {
    id: 'jwt',
    code: 'JWT',
    name: 'JWT Decoder',
    description: 'Decode the header and payload of a JSON Web Token. The signature is not verified.',
    category: 'encoding',
    icon: 'i-pixelarticons-card-id',
    keywords: ['json web token', 'jws', 'bearer', 'claims', 'oauth', 'openid'],
    component: () => import('../components/tools/JwtTool.vue')
  },
  {
    id: 'json',
    code: '{ }',
    name: 'JSON Formatter',
    description: 'Validate, pretty-print and minify JSON with precise error positions.',
    category: 'development',
    icon: 'i-pixelarticons-braces',
    keywords: ['json', 'format', 'beautify', 'prettify', 'minify', 'validate', 'lint', 'sort keys'],
    component: () => import('../components/tools/JsonTool.vue')
  },
  {
    id: 'regex',
    code: '/.*/',
    name: 'Regex Tester',
    description: 'Test JavaScript regular expressions with highlighted matches and capture groups.',
    category: 'development',
    icon: 'i-pixelarticons-text-search',
    keywords: ['regex', 'regexp', 'regular expression', 'pattern', 'match', 'capture group'],
    component: () => import('../components/tools/RegexTool.vue')
  },
  {
    id: 'diff',
    code: '+/-',
    name: 'Text Diff',
    description: 'Compare two texts line by line or word by word and see what was added or removed.',
    category: 'development',
    icon: 'i-pixelarticons-track-changes',
    keywords: ['diff', 'compare', 'difference', 'changes', 'patch', 'merge'],
    component: () => import('../components/tools/DiffTool.vue')
  },
  {
    id: 'color',
    code: '#',
    name: 'Color Converter',
    description: 'Convert colors between HEX, RGB and HSL and check text contrast against WCAG 2.2.',
    category: 'development',
    icon: 'i-pixelarticons-colors-swatch',
    keywords: ['color', 'colour', 'hex', 'rgb', 'hsl', 'contrast', 'wcag', 'accessibility', 'a11y'],
    component: () => import('../components/tools/ColorTool.vue')
  },
  {
    id: 'cron',
    code: '* * *',
    name: 'Cron Explainer',
    description: 'Translate cron expressions into plain English and list the next run times.',
    category: 'development',
    icon: 'i-pixelarticons-hourglass',
    keywords: ['cron', 'crontab', 'schedule', 'job', 'scheduler', 'next run'],
    component: () => import('../components/tools/CronTool.vue')
  },
  {
    id: 'text',
    code: 'Aa',
    name: 'Text Tools',
    description: 'Count characters and words, change case (camelCase, snake_case, …), sort lines and remove duplicates.',
    category: 'text',
    icon: 'i-pixelarticons-text-cursor-input',
    keywords: ['word count', 'character count', 'case', 'camelcase', 'snake_case', 'kebab-case', 'uppercase', 'lowercase', 'sort', 'duplicates', 'lines'],
    component: () => import('../components/tools/TextTool.vue')
  },
  {
    id: 'timestamp',
    code: 'UNIX',
    name: 'Unix Timestamp Converter',
    description: 'Convert Unix timestamps in seconds, milliseconds or nanoseconds to dates in any time zone and back.',
    category: 'time',
    icon: 'i-pixelarticons-clock',
    keywords: ['epoch', 'unix time', 'posix', 'date', 'time zone', 'iso 8601', 'utc', 'milliseconds'],
    component: () => import('../components/tools/TimestampTool.vue')
  },
  {
    id: 'date-calculator',
    code: 'CAL',
    name: 'Date Calculator',
    description: 'Days between two dates, add or subtract days, weeks and months, and find ISO calendar weeks.',
    category: 'time',
    icon: 'i-pixelarticons-calendar-range',
    keywords: ['days between', 'date difference', 'add days', 'business days', 'weekdays', 'calendar week', 'iso week', 'duration'],
    component: () => import('../components/tools/DateTool.vue')
  },
  {
    id: 'unit-converter',
    code: 'm/s',
    name: 'Unit Converter',
    description: 'Convert length, weight, temperature, data sizes, area, volume, speed and time.',
    category: 'calculators',
    icon: 'i-pixelarticons-arrows-horizontal',
    keywords: ['convert', 'metric', 'imperial', 'celsius', 'fahrenheit', 'kilogram', 'pound', 'mile', 'kilometre', 'megabyte', 'mebibyte', 'gigabyte'],
    component: () => import('../components/tools/UnitTool.vue')
  },
  {
    id: 'percentage',
    code: '%',
    name: 'Percentage & VAT Calculator',
    description: 'Percent of a value, shares, percentage change, and VAT from net to gross and back.',
    category: 'calculators',
    icon: 'i-pixelarticons-percent',
    keywords: ['percent', 'percentage', 'vat', 'sales tax', 'net', 'gross', 'discount', 'markup', 'increase', 'decrease'],
    component: () => import('../components/tools/PercentTool.vue')
  },
  {
    id: 'qr-code',
    code: 'QR',
    name: 'QR Code Generator',
    description: 'Create QR codes for text, links or Wi-Fi access and download them as PNG or SVG.',
    category: 'generators',
    icon: 'i-pixelarticons-qr-code',
    keywords: ['qr', 'barcode', 'wifi', 'url', 'link', 'png', 'svg'],
    component: () => import('../components/tools/QrTool.vue')
  },
  {
    id: 'coordinate-picker',
    code: 'LAT',
    name: 'Coordinate Picker',
    description: 'Click on a map to get WGS 84 coordinates in decimal degrees and DMS, or show entered coordinates.',
    category: 'geo',
    icon: 'i-pixelarticons-map-pin',
    keywords: ['map', 'latitude', 'longitude', 'gps', 'wgs84', 'dms', 'degrees minutes seconds', 'location', 'openstreetmap'],
    component: () => import('../components/tools/CoordinatePickerTool.vue')
  },
  {
    id: 'coordinate-transformation',
    code: 'EPSG',
    name: 'Coordinate Transformation',
    description: 'Transform coordinates between WGS 84, Web Mercator, UTM (ETRS89) and Gauss-Krüger, one by one or as CSV.',
    category: 'geo',
    icon: 'i-pixelarticons-sort-horizontal',
    keywords: ['epsg', 'proj4', 'crs', 'utm', 'gauss-krüger', 'gauss-kruger', 'etrs89', 'wgs84', '25832', '25833', '3857', '31467', 'dhdn', 'reproject', 'csv'],
    component: () => import('../components/tools/TransformTool.vue')
  },
  {
    id: 'image-converter',
    code: 'IMG',
    name: 'Image Converter',
    description: 'Convert images to PNG, JPEG or WebP, resize them and remove metadata, many at once.',
    category: 'files',
    icon: 'i-pixelarticons-image-multiple',
    keywords: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'ico', 'avif', 'resize', 'compress', 'exif', 'batch', 'zip'],
    component: () => import('../components/tools/ImageConverterTool.vue')
  },
  {
    id: 'data-converter',
    code: 'CSV',
    name: 'Data Converter',
    description: 'Convert between JSON, YAML, CSV and TSV, including nested objects and spreadsheet exports.',
    category: 'files',
    icon: 'i-pixelarticons-table',
    keywords: ['json', 'yaml', 'yml', 'csv', 'tsv', 'excel', 'spreadsheet', 'table', 'convert', 'export'],
    component: () => import('../components/tools/DataConverterTool.vue')
  },
  {
    id: 'sql-formatter',
    code: 'SQL',
    name: 'SQL Formatter',
    description: 'Format and minify SQL for PostgreSQL, MySQL, SQLite, SQL Server and other dialects.',
    category: 'development',
    icon: 'i-pixelarticons-database',
    keywords: ['sql', 'format', 'beautify', 'pretty print', 'minify', 'query', 'postgres', 'mysql'],
    component: () => import('../components/tools/SqlTool.vue')
  },
  {
    id: 'curl-converter',
    code: 'CRL',
    name: 'cURL Converter',
    description: 'Turn a cURL command into JavaScript fetch, Python requests or HTTPie.',
    category: 'development',
    icon: 'i-pixelarticons-terminal',
    keywords: ['curl', 'fetch', 'python', 'requests', 'httpie', 'http', 'api', 'convert'],
    component: () => import('../components/tools/CurlTool.vue')
  },
  {
    id: 'number-base',
    code: 'BIN',
    name: 'Number Base Converter',
    description: 'Convert integers between binary, octal, decimal, hex and any base, with two\'s complement and bit operations.',
    category: 'development',
    icon: 'i-pixelarticons-binary',
    keywords: ['binary', 'hex', 'hexadecimal', 'octal', 'decimal', 'radix', 'bits', 'twos complement', 'bitwise'],
    component: () => import('../components/tools/NumberBaseTool.vue')
  },
  {
    id: 'markdown',
    code: 'MD',
    name: 'Markdown Preview',
    description: 'Preview Markdown live, convert it to HTML and turn HTML back into Markdown.',
    category: 'text',
    icon: 'i-pixelarticons-file-text',
    keywords: ['markdown', 'md', 'html', 'preview', 'convert', 'gfm'],
    component: () => import('../components/tools/MarkdownTool.vue')
  },
  {
    id: 'test-data',
    code: 'FAK',
    name: 'Test Data Generator',
    description: 'Generate made-up people with names, e-mails, addresses and valid IBANs as JSON, CSV or SQL.',
    category: 'generators',
    icon: 'i-pixelarticons-users',
    keywords: ['fake', 'mock', 'dummy', 'sample data', 'faker', 'seed', 'iban', 'csv', 'sql'],
    component: () => import('../components/tools/TestDataTool.vue')
  },
  {
    id: 'favicon',
    code: 'ICO',
    name: 'Favicon Generator',
    description: 'Create favicon.ico, PNG icons, the Apple touch icon and a web manifest from one image.',
    category: 'generators',
    icon: 'i-pixelarticons-app-windows',
    keywords: ['favicon', 'ico', 'icon', 'apple touch icon', 'manifest', 'pwa'],
    component: () => import('../components/tools/FaviconTool.vue')
  },
  {
    id: 'pdf-tools',
    code: 'PDF',
    name: 'PDF Tools',
    description: 'Merge PDFs, split or extract pages, rotate pages and extract the text.',
    category: 'files',
    icon: 'i-pixelarticons-file-multiple',
    keywords: ['pdf', 'merge', 'combine', 'split', 'extract', 'rotate', 'pages', 'text'],
    component: () => import('../components/tools/PdfTool.vue')
  },
  {
    id: 'ocr',
    code: 'OCR',
    name: 'Text Recognition (OCR)',
    description: 'Read text from images and screenshots in English and German, entirely on your device.',
    category: 'files',
    icon: 'i-pixelarticons-ai-scan',
    keywords: ['ocr', 'text recognition', 'image to text', 'screenshot', 'tesseract', 'scan'],
    component: () => import('../components/tools/OcrTool.vue')
  },
  {
    id: 'pdf-sign',
    code: 'SIG',
    name: 'Sign & Fill PDF',
    description: 'Draw or upload your signature, add text, dates and check marks, and fill in PDF forms. No account, no limit.',
    category: 'files',
    icon: 'i-pixelarticons-pen-square',
    keywords: ['pdf', 'sign', 'signature', 'fill', 'form', 'esign', 'docusign', 'acroform', 'checkbox', 'date'],
    component: () => import('../components/tools/PdfSignTool.vue')
  },
  {
    id: 'pdf-compress',
    code: 'PDZ',
    name: 'Compress PDF',
    description: 'Make PDFs smaller by shrinking the photos inside. Text stays sharp and selectable.',
    category: 'files',
    icon: 'i-pixelarticons-file-minus',
    keywords: ['pdf', 'compress', 'reduce', 'shrink', 'smaller', 'size', 'optimize', 'email'],
    component: () => import('../components/tools/PdfCompressTool.vue')
  },
  {
    id: 'images-to-pdf',
    code: 'I2P',
    name: 'Images to PDF',
    description: 'Combine photos and scans into one PDF, one page per image, on A4, Letter or the image size.',
    category: 'files',
    icon: 'i-pixelarticons-image-arrow-right',
    keywords: ['jpg to pdf', 'png to pdf', 'image to pdf', 'photo', 'scan', 'convert', 'a4'],
    component: () => import('../components/tools/ImagesToPdfTool.vue')
  },
  {
    id: 'image-compressor',
    code: 'PNG',
    name: 'Image Compressor',
    description: 'Shrink PNG, JPEG and WebP files by reducing colours or quality, with a before-and-after comparison.',
    category: 'files',
    icon: 'i-pixelarticons-collapse',
    keywords: ['compress', 'tinypng', 'optimize', 'png', 'jpeg', 'webp', 'quantize', 'palette', 'smaller', 'batch'],
    component: () => import('../components/tools/ImageCompressTool.vue')
  },
  {
    id: 'background-remover',
    code: 'BG',
    name: 'Background Remover',
    description: 'Cut out the subject of a photo with a small AI model that runs on your device. Full resolution PNG.',
    category: 'files',
    icon: 'i-pixelarticons-eraser',
    keywords: ['remove background', 'remove.bg', 'cutout', 'transparent', 'ai', 'segmentation', 'product photo', 'png'],
    component: () => import('../components/tools/BackgroundRemoverTool.vue')
  },
  {
    id: 'video-to-gif',
    code: 'GIF',
    name: 'Video to GIF',
    description: 'Turn a part of a video into an animated GIF, compressed or in full quality. No watermark, no upload.',
    category: 'files',
    icon: 'i-pixelarticons-gif',
    keywords: ['gif', 'video', 'mp4', 'webm', 'mov', 'animation', 'convert', 'ezgif', 'clip'],
    component: () => import('../components/tools/VideoToGifTool.vue')
  },
  {
    id: 'redact',
    code: 'RED',
    name: 'Redact & Pixelate',
    description: 'Black out confidential parts of PDFs and images so nobody can recover them, or pixelate faces and plates for the look.',
    category: 'files',
    icon: 'i-pixelarticons-eye-off',
    keywords: ['redact', 'redaction', 'black out', 'censor', 'pixelate', 'blur', 'anonymize', 'hide', 'privacy', 'gdpr', 'screenshot', 'pdf', 'face', 'licence plate', 'schwärzen', 'verpixeln', 'unkenntlich', 'anonymisieren', 'zensieren', 'datenschutz', 'dsgvo', 'kennzeichen', 'gesicht'],
    component: () => import('../components/tools/RedactTool.vue')
  },
  {
    id: 'time-zones',
    code: 'TZ',
    name: 'Time Zone Planner',
    description: 'Compare the hours of a day across several time zones and find a meeting time that works everywhere.',
    category: 'time',
    icon: 'i-pixelarticons-globe',
    keywords: ['time zone', 'timezone', 'world clock', 'meeting', 'planner', 'utc', 'offset'],
    component: () => import('../components/tools/TimeZoneTool.vue')
  },
  {
    id: 'geo-files',
    code: 'GPX',
    name: 'GPX & GeoJSON Viewer',
    description: 'Show GPX, KML and GeoJSON files on a map, see their length and convert between the formats.',
    category: 'geo',
    icon: 'i-pixelarticons-directions',
    keywords: ['gpx', 'kml', 'geojson', 'track', 'route', 'map', 'convert', 'viewer'],
    component: () => import('../components/tools/GeoFileTool.vue')
  }
]

export function findTool(id: string): ToolDefinition | undefined {
  return tools.find(tool => tool.id === id)
}

export function findCategory(id: string): ToolCategory | undefined {
  return categories.find(category => category.id === id)
}

/** Tools of one category in registry order. */
export function toolsInCategory(id: string): ToolDefinition[] {
  return tools.filter(tool => tool.category === id)
}
