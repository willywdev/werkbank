# werkbank v1 progress

## Fresh start

- [x] Reviewed existing files, no secrets found
- [x] Emptied the repository (separate commit, history unchanged)

## Project setup

- [x] `.gitignore`
- [x] Nuxt with TypeScript (strict)
- [x] Nuxt UI, icons and fonts bundled locally
- [x] ESLint (including the type check in `pnpm lint`)
- [x] Vitest
- [x] Static build for GitHub Pages (base URL, `.nojekyll`, 404 page)
- [x] Content Security Policy via meta tag
- [x] Deploy workflow (GitHub Actions → Pages)
- [x] Tool registry, home page with search, tool route
- [x] English-only UI, routes, code and docs

## Tools

| # | Tool | Category | Logic + tests | UI | Done |
|---|------|----------|---------------|----|------|
| 1 | Password and passphrase generator | Generators | [x] | [x] | [x] |
| 2 | UUID/ULID generator | Generators | [x] | [x] | [x] |
| 3 | Hash generator | Encoding & Hashing | [x] | [x] | [x] |
| 4 | Base64 | Encoding & Hashing | [x] | [x] | [x] |
| 5 | URL encoder/decoder and URL parser | Encoding & Hashing | [x] | [x] | [x] |
| 6 | JWT decoder | Encoding & Hashing | [x] | [x] | [x] |
| 7 | JSON format, validate, minify | Development | [x] | [x] | [x] |
| 8 | Regex tester | Development | [x] | [x] | [x] |
| 9 | Text diff | Development | [x] | [x] | [x] |
| 10 | Color converter with WCAG contrast | Development | [x] | [x] | [x] |
| 11 | Cron expression explainer | Development | [x] | [x] | [x] |
| 12 | Text tools | Text | [x] | [x] | [x] |
| 13 | Unix timestamp ↔ date | Date & Time | [x] | [x] | [x] |
| 14 | Date calculator | Date & Time | [x] | [x] | [x] |
| 15 | Unit converter | Calculators & Converters | [x] | [x] | [x] |
| 16 | Percentage and VAT calculator | Calculators & Converters | [x] | [x] | [x] |
| 17 | QR code generator | Generators | [x] | [x] | [x] |
| 18 | Coordinate picker (geo) | Geo | [x] | [x] | [x] |
| 19 | Coordinate transformation (geo) | Geo | [x] | [x] | [x] |
| 20 | Image converter | File Converters | [x] | [x] | [x] |
| 21 | Data converter (JSON, YAML, CSV, TSV) | File Converters | [x] | [x] | [x] |
| 22 | Token counter | AI & Prompts | [x] | [x] | [x] |
| 23 | Text chunker | AI & Prompts | [x] | [x] | [x] |
| 24 | Files to prompt | AI & Prompts | [x] | [x] | [x] |
| 25 | Invisible characters | AI & Prompts | [x] | [x] | [x] |
| 26 | JSON Schema generator and validator | AI & Prompts | [x] | [x] | [x] |
| 27 | SQL formatter | Development | [x] | [x] | [x] |
| 28 | cURL converter | Development | [x] | [x] | [x] |
| 29 | Number base converter | Development | [x] | [x] | [x] |
| 30 | Markdown preview | Text | [x] | [x] | [x] |
| 31 | Test data generator | Generators | [x] | [x] | [x] |
| 32 | Favicon generator | Generators | [x] | [x] | [x] |
| 33 | PDF tools | File Converters | [x] | [x] | [x] |
| 34 | Text recognition (OCR) | File Converters | [x] | [x] | [x] |
| 35 | Time zone planner | Date & Time | [x] | [x] | [x] |
| 36 | GPX & GeoJSON viewer | Geo | [x] | [x] | [x] |

## Wrap-up

- [x] Dependabot, CodeQL, `SECURITY.md`
- [x] `README.md`
- [x] Definition of Done verified: clean `pnpm install --frozen-lockfile`, `pnpm lint`,
  `pnpm test` (291 tests), `pnpm generate` and `pnpm audit` pass; the `/werkbank/` build
  serves the home page and all 21 tool pages on direct access and reload; no requests
  to other origins than the OpenStreetMap tiles; workflows pass actionlint.
  The deploy workflow itself runs on the first push to `main`
  (requires Settings → Pages → Source: GitHub Actions).
