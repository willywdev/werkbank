# werkbank

Small browser tools for everyday dev work: generators, encoders, converters,
a JSON formatter, regex tester, diff, map tools and so on.

Everything runs client-side. No backend, no tracking, input stays on your
machine. Live at https://werkbank.willyw.dev/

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
as full string literals (`'i-pixelarticons-tools'`), otherwise the build won't
bundle them. Icons come from [Pixelarticons](https://pixelarticons.com) and are
drawn on a 12-pixel grid: use them at 12, 24 or 36 px so they stay sharp.

## Deployment

Pushes to `main` are built and deployed to GitHub Pages by
`.github/workflows/deploy.yml`.

The site sets a strict CSP via `<meta>` tag (see `modules/csp`). The only
external requests are OpenStreetMap tiles on the map pages. Heavy assets (OCR
data, the pdf.js fonts, the background removal model) are served from the site
itself and only loaded by the tools that need them. The language model of the
commit message tool (about 258 MB) is downloaded once per build from a pinned
Hugging Face commit, checked against its SHA-256 hashes and served in 64 MiB
parts (see `modules/llm-assets.ts`); browsers only fetch it after a click. The
optional larger model is not part of the site: `.github/workflows/model-release.yml`
publishes it as a ZIP on a GitHub release, and the page checks each file of a
dropped ZIP against the hashes in `app/utils/llm.ts`. Security issues:
see [SECURITY.md](SECURITY.md).

## Credits

- Passphrases use the [EFF Large Wordlist](https://www.eff.org/dice)
  ([CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/)).
- Icons: [Pixelarticons](https://github.com/halfmage/pixelarticons) by
  Gerrit Halfmann ([MIT](https://github.com/halfmage/pixelarticons/blob/master/LICENSE)).
- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors.
- The background remover uses the u2netp model from
  [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0), run with
  [ONNX Runtime Web](https://onnxruntime.ai/) (MIT).
- The commit message generator runs
  [LFM2-350M](https://huggingface.co/LiquidAI/LFM2-350M) by Liquid AI
  ([LFM Open License v1.0](https://huggingface.co/LiquidAI/LFM2-350M/blob/main/LICENSE),
  a copy is served next to the model) and, optionally,
  [Qwen2.5-Coder-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct)
  (Apache 2.0), both with [Transformers.js](https://github.com/huggingface/transformers.js)
  (Apache 2.0).
