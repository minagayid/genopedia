# Optional Rust projection for the experimental 4HHB display

This is a small replacement for camera projection math in the public human 4HHB SVG chart. The bundled coordinate snapshot, attribution, chain/gap handling, controls, and JavaScript fallback are unchanged. This is not structure inference, alignment, sequence analysis, model training, or a performance benchmark.

Rebuild with a Rust toolchain that has the `wasm32-unknown-unknown` target and run from this frontend directory:

```sh
rustc --edition=2021 --crate-type cdylib --target wasm32-unknown-unknown -C opt-level=z -C panic=abort -C strip=symbols wasm/hemoglobin_projection.rs -o public/wasm/hemoglobin-viewer.wasm
node --test tests/hemoglobin-display.test.mjs
npm run build
```

If the module is absent, blocked, incompatible, or WebAssembly is unavailable, the chart continues with its JavaScript implementation. No provider, account key, or server function is needed.
