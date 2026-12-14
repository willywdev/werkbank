# werkbank

Small browser tools for everyday dev work: generators, encoders, converters,
a JSON formatter, regex tester, diff, map tools and so on.

Everything runs client-side. No backend, no tracking, input stays on your
machine. Live at https://willywdev.github.io/werkbank/

## Development

Node 26 and pnpm (via Corepack).

```sh
corepack enable
pnpm install
pnpm dev        # localhost:3000
pnpm lint
pnpm test
pnpm generate   # static build to .output/public
```

## Adding a tool

- logic in `app/utils/<name>.ts`, with a test in `test/`
- UI in `app/components/tools/<Name>Tool.vue`
- an entry in `app/tools/registry.ts`

Route, search and prerendering pick it up from the registry. Write icon names
as full string literals (`'i-lucide-wrench'`), otherwise the build won't
bundle them.

## Deployment

Pushes to `main` are built and deployed to GitHub Pages by
`.github/workflows/deploy.yml`.

The site sets a strict CSP via `<meta>` tag (see `modules/csp`). The only
external requests are OpenStreetMap tiles on the map pages. Security issues:
see [SECURITY.md](SECURITY.md).

## Credits

- Passphrases use the [EFF Large Wordlist](https://www.eff.org/dice)
  ([CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/)).
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors.
