import type { PopularTask, ToolCategory, ToolCategoryId, ToolDefinition } from './types'

/**
 * Central list of all tools. A new tool is registered here and nowhere else:
 * the home page, search, routing and prerendering all read from this list.
 */

/**
 * Categories in the order they appear on the home page. They are cut by what
 * people want to get done, not by technique, and a tool is listed in every
 * category someone might look for it in (see `also`). Each one has its own
 * accent color and icon so it is easy to recognise and find again.
 */
export const categories: ToolCategory[] = [
  { id: 'pdf', label: 'PDF & Documents', description: 'Merge, compress, sign, fill and redact PDFs', icon: 'i-pixelarticons-file-text', accent: '#a3e635', featured: ['pdf-compress', 'pdf-sign', 'pdf-tools'] },
  { id: 'images', label: 'Images & Video', description: 'Convert, shrink and cut out images, turn videos into GIFs', icon: 'i-pixelarticons-image', accent: '#5eead4', featured: ['image-compressor', 'background-remover', 'image-converter'] },
  { id: 'privacy', label: 'Privacy & Security', description: 'Black out, encrypt and verify before you share', icon: 'i-pixelarticons-shield', accent: '#a78bfa', featured: ['redact', 'encrypt', 'password'] },
  { id: 'text', label: 'Text & Data', description: 'Count, compare, clean up and convert text and tables', icon: 'i-pixelarticons-text-start-t', accent: '#f9a8d4', featured: ['text', 'ocr', 'diff'] },
  { id: 'ai', label: 'AI & Prompts', description: 'Prepare text and code for AI chats and APIs', icon: 'i-pixelarticons-robot', accent: '#e879f9', featured: ['token-counter', 'files-to-prompt', 'text-chunker'] },
  { id: 'development', label: 'Developer', description: 'Format, decode and generate code, IDs and test data', icon: 'i-pixelarticons-code', accent: '#60a5fa', featured: ['json', 'regex', 'jwt'] },
  { id: 'convert', label: 'Calculate & Convert', description: 'Units, percentages, dates and time zones', icon: 'i-pixelarticons-calculator', accent: '#fb923c', featured: ['unit-converter', 'percentage', 'time-zones'] },
  { id: 'geo', label: 'Maps & Coordinates', description: 'Pick places, convert coordinates and view GPS tracks', icon: 'i-pixelarticons-map', accent: '#f87171', featured: ['coordinate-picker', 'coordinate-transformation', 'geo-files'] }
]

/**
 * Categories that were renamed or split up, mapped to the closest current one
 * so that old /categories/<id> links keep working.
 */
export const legacyCategories = new Map<string, ToolCategoryId>([
  ['generators', 'development'],
  ['encoding', 'privacy'],
  ['time', 'convert'],
  ['calculators', 'convert'],
  ['files', 'pdf']
])

export const tools: ToolDefinition[] = [
  {
    id: 'token-counter',
    code: 'TOK',
    name: 'Token Counter',
    description: 'Count the tokens of a text with the GPT tokenizers, see each token and how much of a context window it fills.',
    category: 'ai',
    also: ['text'],
    icon: 'i-pixelarticons-coins',
    keywords: ['tokens', 'tokenizer', 'gpt', 'llm', 'context window', 'tiktoken', 'o200k', 'cl100k', 'prompt', 'count tokens', 'tokens zählen', 'token zählen', 'kontextfenster', 'chatgpt', 'ki', 'kosten'],
    component: () => import('../components/tools/TokenTool.vue')
  },
  {
    id: 'text-chunker',
    code: 'CHK',
    name: 'Text Chunker',
    description: 'Split long text into chunks by characters or tokens with overlap, for RAG and embeddings. Export as JSON.',
    category: 'ai',
    also: ['text'],
    icon: 'i-pixelarticons-cut',
    keywords: ['chunk', 'split', 'rag', 'embedding', 'overlap', 'llm', 'vector', 'text aufteilen', 'text teilen', 'zerlegen', 'abschnitte', 'ki'],
    component: () => import('../components/tools/ChunkTool.vue')
  },
  {
    id: 'files-to-prompt',
    code: 'F2P',
    name: 'Files to Prompt',
    description: 'Drop files or a folder and get one Markdown document with a file tree and code blocks to paste into an AI chat.',
    category: 'ai',
    also: ['development'],
    icon: 'i-pixelarticons-files',
    keywords: ['prompt', 'context', 'codebase', 'concatenate', 'bundle', 'markdown', 'llm', 'folder', 'dateien zusammenfügen', 'ordner', 'quellcode', 'code an ki', 'chatgpt', 'ki'],
    component: () => import('../components/tools/FilesToPromptTool.vue')
  },
  {
    id: 'commit-message',
    code: 'GIT',
    name: 'Commit Message Generator',
    description: 'Turn a git diff or a few words into a Conventional Commit message. Rules find type and scope, a small AI model on your device writes the text.',
    category: 'development',
    also: ['ai'],
    icon: 'i-pixelarticons-git-commit',
    keywords: ['git', 'commit', 'commit message', 'conventional commits', 'semantic commit', 'diff', 'patch', 'changelog', 'feat', 'fix', 'llm', 'local ai', 'webgpu', 'commit nachricht', 'commit-nachricht', 'commit message schreiben', 'commit beschreibung', 'ki', 'ai', 'git diff'],
    component: () => import('../components/tools/CommitMessageTool.vue')
  },
  {
    id: 'invisible-characters',
    code: 'INV',
    name: 'Invisible Characters',
    description: 'Find and remove zero-width characters, hidden Unicode tags, bidi controls, odd spaces and smart quotes.',
    category: 'ai',
    also: ['text', 'privacy'],
    icon: 'i-pixelarticons-hidden',
    keywords: ['zero width', 'unicode', 'hidden text', 'prompt injection', 'tag characters', 'nbsp', 'smart quotes', 'clean', 'sanitize', 'unsichtbare zeichen', 'versteckte zeichen', 'leerzeichen', 'text bereinigen', 'ki text', 'chatgpt', 'ki'],
    component: () => import('../components/tools/InvisibleTool.vue')
  },
  {
    id: 'json-schema',
    code: 'JSC',
    name: 'JSON Schema',
    description: 'Generate a JSON Schema from example data and validate JSON against a schema, e.g. for tool calls and structured output.',
    category: 'ai',
    also: ['development'],
    icon: 'i-pixelarticons-checklist',
    keywords: ['schema', 'validate', 'validator', 'structured output', 'function calling', 'tool use', 'draft 2020-12', 'schema erstellen', 'validieren', 'prüfen', 'ki'],
    component: () => import('../components/tools/JsonSchemaTool.vue')
  },
  {
    id: 'password',
    code: 'PWD',
    name: 'Password Generator',
    description: 'Generate secure passwords and passphrases with cryptographic randomness.',
    category: 'privacy',
    icon: 'i-pixelarticons-key',
    keywords: ['passphrase', 'diceware', 'random', 'secret', 'security', 'passwort', 'kennwort', 'passwort generieren', 'sicheres passwort', 'zufall', 'pin'],
    component: () => import('../components/tools/PasswordTool.vue')
  },
  {
    id: 'uuid',
    code: 'UID',
    name: 'UUID & ULID Generator',
    description: 'Generate UUID v4, UUID v7 and ULID identifiers and inspect existing ones.',
    category: 'development',
    icon: 'i-pixelarticons-barcode',
    keywords: ['guid', 'ulid', 'identifier', 'unique id', 'rfc 9562', 'v4', 'v7', 'eindeutige id', 'zufällige id', 'kennung', 'id generieren'],
    component: () => import('../components/tools/IdTool.vue')
  },
  {
    id: 'hash',
    code: 'SHA',
    name: 'Hash Generator',
    description: 'Compute SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or files and verify checksums.',
    category: 'privacy',
    also: ['development'],
    icon: 'i-pixelarticons-hash',
    keywords: ['sha', 'sha256', 'sha512', 'checksum', 'digest', 'verify', 'web crypto', 'prüfsumme', 'checksumme', 'datei prüfen', 'md5', 'fingerprint', 'integrität'],
    component: () => import('../components/tools/HashTool.vue')
  },
  {
    id: 'base64',
    code: 'B64',
    name: 'Base64 Encoder & Decoder',
    description: 'Encode and decode Base64 for text and files, including URL-safe Base64 and data URLs.',
    category: 'development',
    icon: 'i-pixelarticons-script',
    keywords: ['base64', 'encode', 'decode', 'data url', 'base64url', 'rfc 4648', 'kodieren', 'dekodieren', 'codieren', 'decodieren', 'bild zu base64', 'image to base64'],
    component: () => import('../components/tools/Base64Tool.vue')
  },
  {
    id: 'url',
    code: '%20',
    name: 'URL Encoder & Parser',
    description: 'Percent-encode and decode text, and split URLs into their parts with a query parameter table.',
    category: 'development',
    icon: 'i-pixelarticons-link',
    keywords: ['url', 'uri', 'percent encoding', 'query string', 'parameters', 'urlencode', 'urldecode', 'link kodieren', 'sonderzeichen', 'umlaute in url', 'link zerlegen', 'parameter'],
    component: () => import('../components/tools/UrlTool.vue')
  },
  {
    id: 'encrypt',
    code: 'AES',
    name: 'Encrypt with Password',
    description: 'Encrypt texts and files of any type with a password (AES-256-GCM) and decrypt them again. No account, no upload.',
    category: 'privacy',
    icon: 'i-pixelarticons-lock',
    keywords: ['encrypt', 'decrypt', 'password', 'aes', 'aes-256', 'gcm', 'pbkdf2', 'cipher', 'secret', 'protect', 'verschlüsseln', 'entschlüsseln', 'passwort', 'datei verschlüsseln', 'text verschlüsseln', 'geheim', 'passwortschutz'],
    component: () => import('../components/tools/EncryptTool.vue')
  },
  {
    id: 'jwt',
    code: 'JWT',
    name: 'JWT Decoder',
    description: 'Decode the header and payload of a JSON Web Token. The signature is not verified.',
    category: 'development',
    also: ['privacy'],
    icon: 'i-pixelarticons-card-id',
    keywords: ['json web token', 'jws', 'bearer', 'claims', 'oauth', 'openid', 'token dekodieren', 'token lesen', 'anmeldung', 'login token'],
    component: () => import('../components/tools/JwtTool.vue')
  },
  {
    id: 'json',
    code: '{ }',
    name: 'JSON Formatter',
    description: 'Validate, pretty-print and minify JSON with precise error positions.',
    category: 'development',
    also: ['text'],
    icon: 'i-pixelarticons-braces',
    keywords: ['json', 'format', 'beautify', 'prettify', 'minify', 'validate', 'lint', 'sort keys', 'formatieren', 'einrücken', 'schön machen', 'json prüfen', 'fehler finden', 'komprimieren'],
    component: () => import('../components/tools/JsonTool.vue')
  },
  {
    id: 'regex',
    code: '/.*/',
    name: 'Regex Tester',
    description: 'Test JavaScript regular expressions with highlighted matches and capture groups.',
    category: 'development',
    also: ['text'],
    icon: 'i-pixelarticons-text-search',
    keywords: ['regex', 'regexp', 'regular expression', 'pattern', 'match', 'capture group', 'regulärer ausdruck', 'reguläre ausdrücke', 'muster', 'suchen und ersetzen', 'find and replace'],
    component: () => import('../components/tools/RegexTool.vue')
  },
  {
    id: 'diff',
    code: '+/-',
    name: 'Text Diff',
    description: 'Compare two texts line by line or word by word and see what was added or removed.',
    category: 'text',
    also: ['development'],
    icon: 'i-pixelarticons-track-changes',
    keywords: ['diff', 'compare', 'difference', 'changes', 'patch', 'merge', 'vergleichen', 'texte vergleichen', 'unterschied', 'unterschiede', 'änderungen', 'compare text'],
    component: () => import('../components/tools/DiffTool.vue')
  },
  {
    id: 'color',
    code: '#',
    name: 'Color Converter',
    description: 'Convert colors between HEX, RGB and HSL and check text contrast against WCAG 2.2.',
    category: 'development',
    also: ['convert'],
    icon: 'i-pixelarticons-colors-swatch',
    keywords: ['color', 'colour', 'hex', 'rgb', 'hsl', 'contrast', 'wcag', 'accessibility', 'a11y', 'farbe', 'farben', 'farbcode', 'farbe umrechnen', 'kontrast', 'barrierefreiheit', 'color picker'],
    component: () => import('../components/tools/ColorTool.vue')
  },
  {
    id: 'cron',
    code: '* * *',
    name: 'Cron Explainer',
    description: 'Translate cron expressions into plain English and list the next run times.',
    category: 'development',
    also: ['convert'],
    icon: 'i-pixelarticons-hourglass',
    keywords: ['cron', 'crontab', 'schedule', 'job', 'scheduler', 'next run', 'zeitplan', 'zeitgesteuert', 'wiederkehrend', 'cronjob', 'jede stunde', 'täglich'],
    component: () => import('../components/tools/CronTool.vue')
  },
  {
    id: 'text',
    code: 'Aa',
    name: 'Text Tools',
    description: 'Count characters and words, change case (camelCase, snake_case, …), sort lines and remove duplicates.',
    category: 'text',
    icon: 'i-pixelarticons-text-cursor-input',
    keywords: ['word count', 'character count', 'case', 'camelcase', 'snake_case', 'kebab-case', 'uppercase', 'lowercase', 'sort', 'duplicates', 'lines', 'wörter zählen', 'zeichen zählen', 'wortzähler', 'zeichenzähler', 'großbuchstaben', 'kleinbuchstaben', 'groß klein', 'sortieren', 'duplikate entfernen', 'doppelte zeilen', 'zeilen', 'word counter', 'character counter'],
    component: () => import('../components/tools/TextTool.vue')
  },
  {
    id: 'timestamp',
    code: 'UNIX',
    name: 'Unix Timestamp Converter',
    description: 'Convert Unix timestamps in seconds, milliseconds or nanoseconds to dates in any time zone and back.',
    category: 'convert',
    also: ['development'],
    icon: 'i-pixelarticons-clock',
    keywords: ['epoch', 'unix time', 'posix', 'date', 'time zone', 'iso 8601', 'utc', 'milliseconds', 'zeitstempel', 'datum umrechnen', 'unixzeit', 'sekunden seit 1970'],
    component: () => import('../components/tools/TimestampTool.vue')
  },
  {
    id: 'date-calculator',
    code: 'CAL',
    name: 'Date Calculator',
    description: 'Days between two dates, add or subtract days, weeks and months, and find ISO calendar weeks.',
    category: 'convert',
    icon: 'i-pixelarticons-calendar-range',
    keywords: ['days between', 'date difference', 'add days', 'business days', 'weekdays', 'calendar week', 'iso week', 'duration', 'tage zwischen', 'tage berechnen', 'datum rechnen', 'datumsrechner', 'werktage', 'arbeitstage', 'kalenderwoche', 'kw', 'wochen', 'frist', 'alter berechnen', 'how many days'],
    component: () => import('../components/tools/DateTool.vue')
  },
  {
    id: 'unit-converter',
    code: 'm/s',
    name: 'Unit Converter',
    description: 'Convert length, weight, temperature, data sizes, area, volume, speed and time.',
    category: 'convert',
    icon: 'i-pixelarticons-arrows-horizontal',
    keywords: ['convert', 'metric', 'imperial', 'celsius', 'fahrenheit', 'kilogram', 'pound', 'mile', 'kilometre', 'megabyte', 'mebibyte', 'gigabyte', 'einheiten', 'umrechnen', 'einheiten umrechnen', 'umrechner', 'länge', 'gewicht', 'temperatur', 'meter', 'zoll', 'inch', 'fuß', 'feet', 'liter', 'dateigröße'],
    component: () => import('../components/tools/UnitTool.vue')
  },
  {
    id: 'percentage',
    code: '%',
    name: 'Percentage & VAT Calculator',
    description: 'Percent of a value, shares, percentage change, and VAT from net to gross and back.',
    category: 'convert',
    icon: 'i-pixelarticons-percent',
    keywords: ['percent', 'percentage', 'vat', 'sales tax', 'net', 'gross', 'discount', 'markup', 'increase', 'decrease', 'prozent', 'prozentrechner', 'mehrwertsteuer', 'mwst', 'ust', 'umsatzsteuer', 'brutto netto', 'netto brutto', 'rabatt', 'aufschlag', 'steuer'],
    component: () => import('../components/tools/PercentTool.vue')
  },
  {
    id: 'qr-code',
    code: 'QR',
    name: 'QR Code Generator',
    description: 'Create QR codes for text, links or Wi-Fi access and download them as PNG or SVG.',
    category: 'images',
    icon: 'i-pixelarticons-qr-code',
    keywords: ['qr', 'barcode', 'wifi', 'url', 'link', 'png', 'svg', 'qr code erstellen', 'qr-code', 'wlan', 'link teilen', 'visitenkarte'],
    component: () => import('../components/tools/QrTool.vue')
  },
  {
    id: 'coordinate-picker',
    code: 'LAT',
    name: 'Coordinate Picker',
    description: 'Click on a map to get WGS 84 coordinates in decimal degrees and DMS, or show entered coordinates.',
    category: 'geo',
    icon: 'i-pixelarticons-map-pin',
    keywords: ['map', 'latitude', 'longitude', 'gps', 'wgs84', 'dms', 'degrees minutes seconds', 'location', 'openstreetmap', 'koordinaten', 'karte', 'standort', 'breitengrad', 'längengrad', 'gps koordinaten', 'ort finden'],
    component: () => import('../components/tools/CoordinatePickerTool.vue')
  },
  {
    id: 'coordinate-transformation',
    code: 'EPSG',
    name: 'Coordinate Transformation',
    description: 'Transform coordinates between WGS 84, Web Mercator, UTM (ETRS89) and Gauss-Krüger, one by one or as CSV.',
    category: 'geo',
    also: ['convert'],
    icon: 'i-pixelarticons-sort-horizontal',
    keywords: ['epsg', 'proj4', 'crs', 'utm', 'gauss-krüger', 'gauss-kruger', 'etrs89', 'wgs84', '25832', '25833', '3857', '31467', 'dhdn', 'reproject', 'csv', 'koordinaten umrechnen', 'koordinaten', 'umrechnen', 'projektion', 'gauß-krüger', 'convert coordinates'],
    component: () => import('../components/tools/TransformTool.vue')
  },
  {
    id: 'image-converter',
    code: 'IMG',
    name: 'Image Converter',
    description: 'Convert images to PNG, JPEG or WebP, resize them and remove metadata, many at once.',
    category: 'images',
    icon: 'i-pixelarticons-image-multiple',
    keywords: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp', 'ico', 'avif', 'resize', 'compress', 'exif', 'batch', 'zip', 'bild', 'bilder', 'foto', 'fotos', 'bild umwandeln', 'bild konvertieren', 'format ändern', 'größe ändern', 'verkleinern', 'skalieren', 'zuschneiden', 'jpg zu png', 'png zu jpg', 'heic', 'resize image', 'convert image'],
    component: () => import('../components/tools/ImageConverterTool.vue')
  },
  {
    id: 'data-converter',
    code: 'CSV',
    name: 'Data Converter',
    description: 'Convert between JSON, YAML, CSV and TSV, including nested objects and spreadsheet exports.',
    category: 'text',
    also: ['development'],
    icon: 'i-pixelarticons-table',
    keywords: ['json', 'yaml', 'yml', 'csv', 'tsv', 'excel', 'spreadsheet', 'table', 'convert', 'export', 'umwandeln', 'konvertieren', 'tabelle', 'csv zu json', 'json zu csv', 'daten umwandeln'],
    component: () => import('../components/tools/DataConverterTool.vue')
  },
  {
    id: 'sql-formatter',
    code: 'SQL',
    name: 'SQL Formatter',
    description: 'Format and minify SQL for PostgreSQL, MySQL, SQLite, SQL Server and other dialects.',
    category: 'development',
    icon: 'i-pixelarticons-database',
    keywords: ['sql', 'format', 'beautify', 'pretty print', 'minify', 'query', 'postgres', 'mysql', 'formatieren', 'abfrage', 'datenbank', 'schön machen'],
    component: () => import('../components/tools/SqlTool.vue')
  },
  {
    id: 'curl-converter',
    code: 'CRL',
    name: 'cURL Converter',
    description: 'Turn a cURL command into JavaScript fetch, Python requests or HTTPie.',
    category: 'development',
    icon: 'i-pixelarticons-terminal',
    keywords: ['curl', 'fetch', 'python', 'requests', 'httpie', 'http', 'api', 'convert', 'anfrage', 'api aufruf', 'javascript', 'umwandeln', 'code generieren'],
    component: () => import('../components/tools/CurlTool.vue')
  },
  {
    id: 'number-base',
    code: 'BIN',
    name: 'Number Base Converter',
    description: 'Convert integers between binary, octal, decimal, hex and any base, with two\'s complement and bit operations.',
    category: 'development',
    also: ['convert'],
    icon: 'i-pixelarticons-binary',
    keywords: ['binary', 'hex', 'hexadecimal', 'octal', 'decimal', 'radix', 'bits', 'twos complement', 'bitwise', 'binär', 'binärzahl', 'hexadezimal', 'dezimal', 'oktal', 'zahlensystem', 'umrechnen'],
    component: () => import('../components/tools/NumberBaseTool.vue')
  },
  {
    id: 'markdown',
    code: 'MD',
    name: 'Markdown Preview',
    description: 'Preview Markdown live, convert it to HTML and turn HTML back into Markdown.',
    category: 'text',
    also: ['development'],
    icon: 'i-pixelarticons-file-text',
    keywords: ['markdown', 'md', 'html', 'preview', 'convert', 'gfm', 'vorschau', 'markdown zu html', 'readme', 'formatierung'],
    component: () => import('../components/tools/MarkdownTool.vue')
  },
  {
    id: 'test-data',
    code: 'FAK',
    name: 'Test Data Generator',
    description: 'Generate made-up people with names, e-mails, addresses and valid IBANs as JSON, CSV or SQL.',
    category: 'development',
    icon: 'i-pixelarticons-users',
    keywords: ['fake', 'mock', 'dummy', 'sample data', 'faker', 'seed', 'iban', 'csv', 'sql', 'testdaten', 'beispieldaten', 'dummy daten', 'zufällige namen', 'adressen', 'namen', 'fake daten'],
    component: () => import('../components/tools/TestDataTool.vue')
  },
  {
    id: 'favicon',
    code: 'ICO',
    name: 'Favicon Generator',
    description: 'Create favicon.ico, PNG icons, the Apple touch icon and a web manifest from one image.',
    category: 'images',
    also: ['development'],
    icon: 'i-pixelarticons-app-windows',
    keywords: ['favicon', 'ico', 'icon', 'apple touch icon', 'manifest', 'pwa', 'webseiten icon', 'website icon', 'symbol', 'app icon', 'logo'],
    component: () => import('../components/tools/FaviconTool.vue')
  },
  {
    id: 'pdf-tools',
    code: 'PDF',
    name: 'PDF Tools',
    description: 'Merge PDFs, split or extract pages, rotate pages and extract the text.',
    category: 'pdf',
    icon: 'i-pixelarticons-file-multiple',
    keywords: ['pdf', 'merge', 'combine', 'split', 'extract', 'rotate', 'pages', 'text', 'pdf zusammenfügen', 'pdfs zusammenfügen', 'zusammenführen', 'pdf teilen', 'pdf aufteilen', 'seiten entfernen', 'seiten löschen', 'seiten drehen', 'pdf drehen', 'text aus pdf', 'merge pdf', 'split pdf'],
    component: () => import('../components/tools/PdfTool.vue')
  },
  {
    id: 'ocr',
    code: 'OCR',
    name: 'Text Recognition (OCR)',
    description: 'Read text from images and screenshots in English and German, entirely on your device.',
    category: 'text',
    also: ['pdf', 'images'],
    icon: 'i-pixelarticons-ai-scan',
    keywords: ['ocr', 'text recognition', 'image to text', 'screenshot', 'tesseract', 'scan', 'texterkennung', 'text erkennen', 'text aus bild', 'bild zu text', 'foto zu text', 'screenshot zu text', 'scannen', 'abschreiben'],
    component: () => import('../components/tools/OcrTool.vue')
  },
  {
    id: 'pdf-sign',
    code: 'SIG',
    name: 'Sign & Fill PDF',
    description: 'Draw or upload your signature, add text, dates and check marks, and fill in PDF forms. No account, no limit.',
    category: 'pdf',
    icon: 'i-pixelarticons-pen-square',
    keywords: ['pdf', 'sign', 'signature', 'fill', 'form', 'esign', 'docusign', 'acroform', 'checkbox', 'date', 'unterschrift', 'unterschreiben', 'pdf unterschreiben', 'formular', 'formular ausfüllen', 'ausfüllen', 'signieren', 'vertrag', 'sign pdf'],
    component: () => import('../components/tools/PdfSignTool.vue')
  },
  {
    id: 'pdf-compress',
    code: 'PDZ',
    name: 'Compress PDF',
    description: 'Make PDFs smaller by shrinking the photos inside. Text stays sharp and selectable.',
    category: 'pdf',
    icon: 'i-pixelarticons-file-minus',
    keywords: ['pdf', 'compress', 'reduce', 'shrink', 'smaller', 'size', 'optimize', 'email', 'pdf verkleinern', 'verkleinern', 'komprimieren', 'pdf komprimieren', 'dateigröße', 'kleiner machen', 'zu groß', 'shrink pdf', 'reduce pdf size'],
    component: () => import('../components/tools/PdfCompressTool.vue')
  },
  {
    id: 'images-to-pdf',
    code: 'I2P',
    name: 'Images to PDF',
    description: 'Combine photos and scans into one PDF, one page per image, on A4, Letter or the image size.',
    category: 'pdf',
    also: ['images'],
    icon: 'i-pixelarticons-image-arrow-right',
    keywords: ['jpg to pdf', 'png to pdf', 'image to pdf', 'photo', 'scan', 'convert', 'a4', 'bild zu pdf', 'bilder zu pdf', 'foto zu pdf', 'jpg in pdf', 'png in pdf', 'scan zu pdf', 'umwandeln', 'dokument'],
    component: () => import('../components/tools/ImagesToPdfTool.vue')
  },
  {
    id: 'image-compressor',
    code: 'PNG',
    name: 'Image Compressor',
    description: 'Shrink PNG, JPEG and WebP files by reducing colours or quality, with a before-and-after comparison.',
    category: 'images',
    icon: 'i-pixelarticons-collapse',
    keywords: ['compress', 'tinypng', 'optimize', 'png', 'jpeg', 'webp', 'quantize', 'palette', 'smaller', 'batch', 'bild verkleinern', 'bilder verkleinern', 'foto verkleinern', 'komprimieren', 'bild komprimieren', 'dateigröße', 'kleiner machen', 'reduce image size', 'compress image'],
    component: () => import('../components/tools/ImageCompressTool.vue')
  },
  {
    id: 'background-remover',
    code: 'BG',
    name: 'Background Remover',
    description: 'Cut out the subject of a photo with a small AI model that runs on your device. Full resolution PNG.',
    category: 'images',
    also: ['ai'],
    icon: 'i-pixelarticons-eraser',
    keywords: ['remove background', 'remove.bg', 'cutout', 'transparent', 'ai', 'segmentation', 'product photo', 'png', 'hintergrund entfernen', 'freistellen', 'hintergrund', 'ausschneiden', 'transparent machen', 'transparenter hintergrund', 'produktfoto', 'remove bg'],
    component: () => import('../components/tools/BackgroundRemoverTool.vue')
  },
  {
    id: 'video-to-gif',
    code: 'GIF',
    name: 'Video to GIF',
    description: 'Turn a part of a video into an animated GIF, compressed or in full quality. No watermark, no upload.',
    category: 'images',
    icon: 'i-pixelarticons-gif',
    keywords: ['gif', 'video', 'mp4', 'webm', 'mov', 'animation', 'convert', 'ezgif', 'clip', 'video zu gif', 'gif erstellen', 'video umwandeln', 'meme'],
    component: () => import('../components/tools/VideoToGifTool.vue')
  },
  {
    id: 'redact',
    code: 'RED',
    name: 'Redact & Pixelate',
    description: 'Black out confidential parts of PDFs and images so nobody can recover them, or pixelate faces and plates for the look.',
    category: 'privacy',
    also: ['pdf', 'images'],
    icon: 'i-pixelarticons-eye-off',
    keywords: ['redact', 'redaction', 'black out', 'censor', 'pixelate', 'blur', 'anonymize', 'hide', 'privacy', 'gdpr', 'screenshot', 'pdf', 'face', 'licence plate', 'schwärzen', 'verpixeln', 'unkenntlich', 'anonymisieren', 'zensieren', 'datenschutz', 'dsgvo', 'kennzeichen', 'gesicht'],
    component: () => import('../components/tools/RedactTool.vue')
  },
  {
    id: 'time-zones',
    code: 'TZ',
    name: 'Time Zone Planner',
    description: 'Compare the hours of a day across several time zones and find a meeting time that works everywhere.',
    category: 'convert',
    icon: 'i-pixelarticons-globe',
    keywords: ['time zone', 'timezone', 'world clock', 'meeting', 'planner', 'utc', 'offset', 'zeitzone', 'zeitzonen', 'uhrzeit', 'weltzeit', 'weltuhr', 'termin', 'meeting planen', 'zeitverschiebung'],
    component: () => import('../components/tools/TimeZoneTool.vue')
  },
  {
    id: 'geo-files',
    code: 'GPX',
    name: 'GPX & GeoJSON Viewer',
    description: 'Show GPX, KML and GeoJSON files on a map, see their length and convert between the formats.',
    category: 'geo',
    icon: 'i-pixelarticons-directions',
    keywords: ['gpx', 'kml', 'geojson', 'track', 'route', 'map', 'convert', 'viewer', 'karte', 'strecke', 'route anzeigen', 'wanderung', 'radtour', 'gps datei', 'track anzeigen'],
    component: () => import('../components/tools/GeoFileTool.vue')
  }
]

export function findTool(id: string): ToolDefinition | undefined {
  return tools.find(tool => tool.id === id)
}

export function findCategory(id: string): ToolCategory | undefined {
  return categories.find(category => category.id === id)
}

/** Main category first, then the further ones. */
export function categoriesOf(tool: ToolDefinition): ToolCategoryId[] {
  return [tool.category, ...(tool.also ?? [])]
}

/**
 * Tools listed in one category: the featured ones first, then those with it as
 * main category, then the ones that only appear there as a further category,
 * each in registry order.
 */
export function toolsInCategory(id: string): ToolDefinition[] {
  const featured = findCategory(id)?.featured ?? []
  const listed = [
    ...tools.filter(tool => tool.category === id),
    ...tools.filter(tool => tool.also?.includes(id as ToolCategoryId))
  ]
  const rank = (tool: ToolDefinition) => featured.includes(tool.id) ? featured.indexOf(tool.id) : featured.length
  // Array sort is stable, so everything that is not featured keeps its order.
  return listed.sort((a, b) => rank(a) - rank(b))
}

/** Tasks people search for most, shown on the home page and on empty searches. */
export const popularTasks: PopularTask[] = [
  { label: 'Compress PDF', tool: 'pdf-compress' },
  { label: 'Sign a PDF', tool: 'pdf-sign' },
  { label: 'Merge PDFs', tool: 'pdf-tools' },
  { label: 'JPG to PDF', tool: 'images-to-pdf' },
  { label: 'Remove background', tool: 'background-remover' },
  { label: 'Shrink images', tool: 'image-compressor' },
  { label: 'Text from image', tool: 'ocr' },
  { label: 'Format JSON', tool: 'json' },
  { label: 'Generate password', tool: 'password' }
]

/**
 * Tools that fit next to the given one: shared categories weigh most, then
 * shared keywords. Ties keep registry order.
 */
export function relatedTools(tool: ToolDefinition, limit = 3): ToolDefinition[] {
  const own = new Set(categoriesOf(tool))
  const words = new Set(tool.keywords)
  return tools
    .filter(other => other.id !== tool.id)
    .map((other, index) => ({
      other,
      index,
      score: categoriesOf(other).filter(id => own.has(id)).length * 3
        + (other.category === tool.category ? 1 : 0)
        + other.keywords.filter(word => words.has(word)).length
    }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(entry => entry.other)
}
