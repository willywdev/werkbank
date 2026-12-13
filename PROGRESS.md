# werkbank v1 progress

## Fresh start

- [x] Reviewed existing files, no secrets found
- [x] Emptied the repository (separate commit, history unchanged)

## Project setup

- [x] `.gitignore`
- [x] Nuxt with TypeScript (strict)
- [x] Nuxt UI, icons bundled locally, system fonts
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
| 15 | Unit converter | Calculators & Converters | [ ] | [ ] | [ ] |
| 16 | Percentage and VAT calculator | Calculators & Converters | [ ] | [ ] | [ ] |
| 17 | QR code generator | Generators | [ ] | [ ] | [ ] |
| 18 | Coordinate picker (geo) | Geo | [ ] | [ ] | [ ] |
| 19 | Coordinate transformation (geo) | Geo | [ ] | [ ] | [ ] |

## Wrap-up

- [ ] Dependabot, CodeQL, `SECURITY.md`
- [ ] `README.md`
- [ ] Definition of Done fully verified
