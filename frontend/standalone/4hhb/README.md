# GenoPedia public human 4HHB Pages companion

A standalone, static page for the experimental human hemoglobin 4HHB backbone. It is not the existing GenoPedia site and is not a structure prediction, alignment, medical, or sequence-processing tool. It uses only its bundled 4HHB fixture, shared SVG viewer, and the local Rust/WASM projection with JavaScript fallback. No account, functions, upstream fetches, telemetry, or secrets. External archive/paper links are opt-in clicks only.

From `frontend/` on the reviewed 4HHB candidate, with Node 24 and npm:

```sh
npm ci
npx --no-install tsc -p standalone/4hhb/tsconfig.json
node --test tests/hemoglobin-display.test.mjs
node standalone/4hhb/build.mjs
# Optional: installed Python Playwright + Chromium; no live provider calls.
GENOPEDIA_TEST_BROWSER=/path/to/chromium python standalone/4hhb/browser_test.py -v
```

Only `dist-4hhb/` is intended for a **separate** Cloudflare Pages project. Do not publish full app `dist/`, reuse any production alias, or add API bindings. `build.mjs` rejects non-allowlisted full-app modules, provider references and extra outputs; it lists exact file hashes. `_headers` applies same-origin-only runtime resources. See `wasm/README.md` for recompiling the 590-byte Rust helper. Retain the reviewed Git SHA and deployment ID in release evidence; file hashes alone do not prove branch linkage.

Cloudflare release target: `genopedia-structure-atlas`, production branch `master`, root directory `frontend` and output `dist-4hhb`. Production builds run the WASM projection tests before publishing. Git integrations are considered working only after Cloudflare's canonical deployment identifies the matching GitHub commit.
