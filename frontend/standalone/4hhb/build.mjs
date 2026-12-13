import { access, copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const root = dirname(fileURLToPath(import.meta.url));
const frontend = resolve(root, '../..');
const out = resolve(frontend, 'dist-4hhb');
const viewer = join(frontend, 'src/components/references/CuratedStructureViewer.tsx');
const sourceFiles = new Set([
  viewer, join(frontend, 'src/assets/hemoglobin-backbones.json'), join(frontend, 'src/lib/hemoglobinDisplay.ts'),
]);
const verifyOutput = {
  name: 'allowlist-4hhb-app-modules',
  generateBundle(_options, bundle) {
    for (const output of Object.values(bundle)) {
      if (output.type !== 'chunk') continue;
      for (const id of Object.keys(output.modules)) {
        if (id.startsWith(frontend + '/src/') && !sourceFiles.has(id)) {
          throw new Error('Unexpected full-app module in 4HHB Pages export: ' + id);
        }
      }
      if (/alphafold\.ebi\.ac\.uk|project-ai-gateway|rest\.uniprot\.org/.test(output.code)) {
        throw new Error('Unexpected upstream service reference in 4HHB Pages export');
      }
    }
  },
};
await access(join(frontend, 'public/wasm/hemoglobin-viewer.wasm'));
await build({
  configFile: false, root, publicDir: false, base: './',
  plugins: [react(), verifyOutput],
  css: { postcss: { plugins: [
    tailwindcss({content: [join(root, 'index.html'), join(root, 'main.tsx'), viewer],
      theme:{extend:{colors:{brand:{300:'#6ee7b7'}}}}}), autoprefixer(),
  ] } },
  build: {outDir: out, emptyOutDir: true, sourcemap: false},
});
await mkdir(join(out, 'wasm'));
await copyFile(join(frontend, 'public/wasm/hemoglobin-viewer.wasm'), join(out, 'wasm/hemoglobin-viewer.wasm'));
await writeFile(join(out, '_headers'),
  "/*\n  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n");
const top = (await readdir(out)).sort();
const allowed = ['_headers','assets','index.html','wasm'];
if (JSON.stringify(top) !== JSON.stringify(allowed)) throw new Error('Unapproved Pages output ' + top.join(', '));
const assets = await readdir(join(out, 'assets'));
if (assets.length !== 2 || !assets.every(a => /^index-[\w-]+\.(js|css)$/.test(a))) throw new Error('Unexpected static assets');
if ((await readdir(join(out, 'wasm'))).join() !== 'hemoglobin-viewer.wasm') throw new Error('Unexpected WASM assets');
for (const path of ['_headers','index.html', ...assets.sort().map(a => 'assets/'+a), 'wasm/hemoglobin-viewer.wasm']) {
  const bytes = await readFile(join(out,path));
  console.log(createHash('sha256').update(bytes).digest('hex'), bytes.length, path);
}
