import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { instantiateDisplayWasm, loadDisplayWasm, projectDisplayJs } from '../src/lib/hemoglobinDisplay.ts';

const bytes = await readFile(new URL('../public/wasm/hemoglobin-viewer.wasm', import.meta.url));
const entry = JSON.parse(await readFile(new URL('../src/assets/hemoglobin-backbones.json', import.meta.url), 'utf8'))['4HHB'];
const module = new WebAssembly.Module(bytes);
const wasm = instantiateDisplayWasm(bytes);

test('Rust module is dependency-free and rejects out-of-bounds counts', () => {
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  assert.ok(wasm);
  const { display_capacity, project_display } = new WebAssembly.Instance(module).exports;
  assert.equal(display_capacity(), 574);
  assert.equal(project_display(575, 1, 0, 1, 0, 1), 0);
  assert.equal(project_display(1, 1, 0, 1, 0, NaN), 0);
});

test('Rust/browser projection matches JS for all 574 curated points and both subunit subsets', () => {
  for (const group of [['A','B','C','D'], ['A','C'], ['B','D']]) {
    const coords = group.flatMap(chain => entry.chains[chain].map(([,x,y,z]) => [x,y,z]));
    for (const [yaw,pitch] of [[0,0],[26,-22],[180,90],[-90,-90],[45,38]]) {
      const [yr, pr] = [yaw, pitch].map(degrees => Math.PI * degrees / 180);
      const rotation = { cy: Math.cos(yr), sy: Math.sin(yr), cp: Math.cos(pr), sp: Math.sin(pr), scale: 2 };
      const expected = projectDisplayJs(coords, rotation);
      const actual = wasm(coords, rotation);
      assert.equal(actual.length, expected.length);
      for (const [i, values] of actual.entries()) {
        values.forEach((value, j) => assert.ok(Math.abs(value - expected[i][j]) < 1e-10));
      }
    }
  }
});

test('missing or corrupt WASM keeps the JS viewer available', async () => {
  assert.equal(instantiateDisplayWasm(new Uint8Array([0,1,2])), null);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('not found', {status: 404});
    assert.equal(await loadDisplayWasm('/wasm/blocked.wasm', new AbortController().signal), null);
    assert.deepEqual(projectDisplayJs([[0,0,0]], { cy:1, sy:0, cp:1, sp:0, scale:2 }), [[110,92,0]]);
  } finally { globalThis.fetch = original; }
});
