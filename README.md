# werkbank

A collection of small everyday tools for developers and anyone who works with
data: generators, encoders, converters, calculators, file converters and two
map tools.
Everything runs in the browser. There is no backend, no account, no tracking,
and input never leaves the device.

The site is a static Nuxt app deployed to GitHub Pages under `/werkbank/`.

## Tools

| Category | Tools |
| --- | --- |
| Generators | Password and passphrase generator, UUID v4/v7 and ULID generator, QR code generator |
| Encoding & Hashing | SHA hashes of text and files, Base64 (text, files, data URLs), URL encoding and parsing |
| Development | JWT decoder, JSON formatter and validator, regex tester, text diff, color converter with WCAG contrast, cron expression explainer |
| Text | Character/word counts, case conversion, sorting and de-duplicating lines |
| Date & Time | Unix timestamp converter with time zones, date calculator with ISO weeks |
| Calculators & Converters | Unit converter, percentage and VAT calculator |
| File Converters | Image converter (PNG, JPEG, WebP with resizing, batch and ZIP download), data converter (JSON, YAML, CSV, TSV) |
| Geo | Coordinate picker on a map, coordinate transformation between EPSG systems |

Audio, video and office documents are deliberately not covered: converting them
in the browser needs WebAssembly builds of tens of megabytes (ffmpeg) and
cross-origin isolation headers, which GitHub Pages cannot send.

## Running locally

Requirements: Node.js 26 (current LTS) and pnpm. The pnpm version is pinned
in `package.json`; with Corepack it is picked up automatically:

```sh
corepack enable
pnpm install
pnpm dev          # http://localhost:3000
```

Other scripts:

```sh
pnpm lint         # ESLint and vue-tsc type check
pnpm test         # Vitest unit tests
pnpm generate     # static build into .output/public
```

To check the build the way GitHub Pages serves it, build with the base path
and serve the output from a `werkbank` subfolder:

```sh
NUXT_APP_BASE_URL=/werkbank/ pnpm generate
mkdir -p /tmp/site && rm -rf /tmp/site/werkbank && cp -r .output/public /tmp/site/werkbank
python3 -m http.server --directory /tmp/site 8000   # http://localhost:8000/werkbank/
```

## Project structure

```
app/
  tools/registry.ts     list of categories and tools (single source of truth)
  tools/types.ts        types for tools and categories
  pages/index.vue       home page: search and categories; also serves
                        /categories/<id>, where a category opens in place
  pages/tools/[id].vue  page for each tool, loads the tool component lazily
  components/tools/     one component per tool (UI only)
  components/geo/       Leaflet map, used by the two geo tools
  utils/                pure, tested logic for every tool
  workers/              Web Worker for the regex tester
modules/
  csp/                  writes the Content Security Policy into every page
  tool-routes.ts        adds every /tools/<id> route to prerendering
test/                   Vitest tests for utils/ and the CSP module
```

## Adding a tool

1. Write the logic as pure functions in `app/utils/<name>.ts`. Keep browser
   APIs out of it where possible, so it can be tested in Node.
2. Add `test/<name>.test.ts` and cover the normal cases, edge cases and
   invalid input.
3. Build the UI in `app/components/tools/<Name>Tool.vue` with Nuxt UI
   components. Show errors with `UAlert` instead of throwing. Values that
   depend on the current time or on randomness belong in `onMounted`, so
   they are not baked into the prerendered HTML.
4. Register the tool in `app/tools/registry.ts`:

   ```ts
   {
     id: 'my-tool',                 // becomes /tools/my-tool
     code: 'MY',                    // short label on the keycap, 1 to 5 characters
     name: 'My Tool',
     description: 'One sentence shown on the tile and the tool page.',
     category: 'development',       // one of the ids in `categories`
     icon: 'i-lucide-wrench',       // any Lucide icon
     keywords: ['search', 'terms'],
     component: () => import('../components/tools/MyTool.vue')
   }
   ```

   The category page, search, route and prerendering pick it up from there.
5. Run `pnpm lint`, `pnpm test` and `pnpm generate`.

Icons are bundled at build time from `@iconify-json/lucide`. The build scans
`app/` for icon names, so write them as complete string literals
(`'i-lucide-wrench'`), not assembled at runtime.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main` (and checks pull
requests without deploying):

1. install with the frozen lockfile,
2. `pnpm lint`, `pnpm test`, `pnpm audit --audit-level high`,
3. `pnpm generate` with `NUXT_APP_BASE_URL=/<repository name>/`,
4. upload `.output/public` and deploy it with `actions/deploy-pages`.

One-time setup in the repository: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

Every tool route is prerendered to its own `index.html`, so opening or
reloading `/werkbank/tools/<id>` directly works without a server-side
fallback. Unknown paths get the generated `404.html`. A `.nojekyll` file is
included so GitHub Pages serves the `_nuxt` folder.

## Security decisions

**Everything stays local.** There are no API calls, analytics, CDNs or web
fonts. Icons are bundled into the JavaScript (`icon.provider: 'none'`, no
fallback to the Iconify API) and the system font stack is used. The only
external requests are OpenStreetMap tiles on the two map pages.

**Content Security Policy.** GitHub Pages cannot set HTTP headers, so the
policy is written into every prerendered page as
`<meta http-equiv="Content-Security-Policy">` by `modules/csp`:

```
default-src 'self'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://tile.openstreetmap.org; font-src 'self';
connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none';
frame-src 'none'; base-uri 'none'; form-action 'self'; upgrade-insecure-requests
```

- Scripts: no `'unsafe-inline'` and no `'unsafe-eval'`. The few inline
  scripts Nuxt emits (import map, runtime config) are allowed by
  their SHA-256 hashes, computed per page at build time.
- Styles: `'unsafe-inline'` is needed. Vue style bindings, Nuxt UI components
  (positioning of popovers, sliders), Leaflet and the bundled icons set inline
  styles. Style injection is far less dangerous than script injection, and
  `img-src`/`connect-src` stay restricted, which limits data exfiltration
  through CSS.
- `frame-ancestors` and `report-uri` are ignored in `<meta>` policies and are
  therefore not used.

**Referrer.** Pages set `<meta name="referrer" content="no-referrer">`. The
OpenStreetMap tile usage policy, however, requires a Referer header and
blocks tiles without one. The tile layer therefore sets
`referrerPolicy: 'strict-origin'` on the tile images only, which sends just
the site origin (`https://<user>.github.io/`), never the page path. Tile
attribution is always visible on the map. See the
[tile usage policy](https://operations.osmfoundation.org/policies/tiles/).

**Lazy geo code.** Leaflet, proj4 and the map styles are loaded only on the
map pages and only in the browser. EPSG definitions are bundled in
`app/utils/crs.ts`; no definition service is contacted.

**Untrusted input.**

- No `v-html` anywhere (enforced by ESLint); highlighted output such as regex
  matches and diffs is rendered from segments as text.
- The regex tester runs every pattern in a Web Worker that is terminated
  after 1 second, so catastrophic backtracking (ReDoS) cannot freeze the page.
- Files are read in memory only and size-limited: 200 MB for hashing, 10 MB
  for Base64 and the data converter, 50 MB per image and 50 images per batch
  (at most 50 megapixels each). The diff is limited to 20,000 lines or words
  and an edit distance of 3,000.
- Image types are detected from the file content, not the name. SVGs are
  rendered as images, where browsers neither run their scripts nor load
  external resources. Re-encoding drops EXIF data such as GPS positions.
- YAML is parsed with the default alias limit of the `yaml` package, which
  stops “billion laughs” expansion. CSV export can prefix cells starting with
  `=`, `+`, `-` or `@` so spreadsheet programs do not run them as formulas.
- Colors in generated SVGs (QR codes) are normalised to hex before use.
- Random values (passwords, UUIDs, ULIDs) come from `crypto.getRandomValues`
  with rejection sampling to avoid modulo bias.

**Storage.** Tool input is not persisted. The only value in `localStorage` is
the light/dark mode preference.

**Supply chain.**

- Runtime dependencies are kept small: Nuxt, Vue, Nuxt UI (with Tailwind),
  Lucide icons, Leaflet, proj4, uqr (QR encoding) and yaml. ZIP archives and
  CSV are written in-house.
- The lockfile is committed; CI installs with `--frozen-lockfile` and fails on
  high or critical `pnpm audit` findings. Install scripts of dependencies are
  not run (`allowBuilds` in `pnpm-workspace.yaml`).
- All GitHub Actions are pinned to commit SHAs. Workflows start with
  `permissions: {}`; the build job only gets `contents: read`, and
  `pages: write` plus `id-token: write` exist only in the deploy job.
- Dependabot updates npm packages and actions weekly; CodeQL analyses the code
  and the workflows.

Vulnerabilities can be reported as described in [SECURITY.md](SECURITY.md).

## Third-party data and libraries

- Passphrases use the [EFF Large Wordlist](https://www.eff.org/dice) by the
  Electronic Frontier Foundation, licensed under
  [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/).
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors, tiles by the OpenStreetMap Foundation.
- [Leaflet](https://leafletjs.com/) (BSD-2-Clause),
  [proj4js](https://github.com/proj4js/proj4js) (MIT),
  [uqr](https://github.com/unjs/uqr) (MIT),
  [yaml](https://github.com/eemeli/yaml) (ISC),
  [Lucide](https://lucide.dev/) icons (ISC).
